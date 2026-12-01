"""Validate the registered assertion protocol; runtime failures remain separate."""
from collections import Counter


def classify_assertions(runtime):
    records = [record for record in runtime.get('records', [])
               if record['event'].startswith('assertion.')]
    issues, cases, sites = [], {}, {}
    start = stop = active = None

    def refuse(message):
        issues.append(message)

    def member_list(values):
        return (isinstance(values, list) and bool(values)
                and all(isinstance(value, str) and value for value in values)
                and len(set(values)) == len(values))

    for record in records:
        event, data = record['event'], record['data']
        if record['stream'] != runtime.get('rootStream'):
            refuse('assertion event belongs to another runtime stream')
            continue
        if stop is not None:
            refuse('assertion event follows suite completion')
        if event == 'assertion.suite.start':
            names = data.get('cases')
            if start is not None or not member_list(names):
                refuse('suite must start once with a nonempty unique case population')
                continue
            if not isinstance(data.get('owner'), dict) or not isinstance(data.get('source'), dict):
                refuse('suite source identities are absent')
            start = data
            cases = {name: {'name': name, 'started': False, 'outcome': None} for name in names}
            continue
        if event == 'assertion.issue':
            refuse(data.get('message') or 'assertion producer reported an issue')
            continue
        if start is None:
            refuse('assertion event precedes suite start')
            continue
        if data.get('owner') != start.get('owner') or data.get('suite') != start.get('suite'):
            refuse('assertion owner identity changes inside the suite')
        name, site_id = data.get('case'), data.get('site')
        if event == 'assertion.site.register':
            declaration, members = data.get('declaration'), data.get('members')
            if (active is not None or name not in cases or not isinstance(site_id, str) or not site_id
                    or site_id in sites or not isinstance(declaration, dict)
                    or declaration.get('id') != site_id
                    or members is not None and not member_list(members)):
                refuse('assertion site registration is duplicate or malformed')
                continue
            sites[site_id] = {'site': site_id, 'case': name, 'members': members,
                              'declaration': declaration, 'starts': {}, 'outcomes': {}}
            continue
        if event == 'assertion.case.start':
            if active is not None or name not in cases or cases[name]['started']:
                refuse('case start is unregistered, overlapping or repeated')
                continue
            active = name
            cases[name]['started'] = True
            continue
        if event.startswith('assertion.site.'):
            site = sites.get(site_id)
            if site is None or active != name or site['case'] != name:
                refuse('assertion observation is outside its registered case')
                continue
            if event == 'assertion.site.members':
                if site['members'] is not None or site['starts'] or not member_list(data.get('members')):
                    refuse('loop membership is empty, duplicate or declared after execution')
                else:
                    site['members'] = data['members']
                continue
            member = data.get('member')
            if site['members'] is None or member not in site['members']:
                refuse('assertion instance is absent from its explicit membership')
                continue
            if event == 'assertion.site.start':
                location = data.get('location', {})
                expected = site['declaration'].get('invocation', {})
                if (member in site['starts'] or location.get('path') != start['owner'].get('path')
                        or any(location.get(key) != expected.get(key) for key in ('line', 'column'))):
                    refuse('assertion execution repeats a member or changes lexical location')
                site['starts'][member] = data
            elif event == 'assertion.site.outcome':
                if (member not in site['starts'] or member in site['outcomes']
                        or data.get('state') not in ('pass', 'fail', 'error')
                        or data.get('kind') != ('error' if data.get('state') == 'error' else 'assertion')):
                    refuse('assertion outcome lacks one start or has an unsupported outcome')
                site['outcomes'][member] = data
            else:
                refuse('unknown assertion site event')
            continue
        if event == 'assertion.case.outcome':
            if active != name or name not in cases or cases[name]['outcome'] is not None:
                refuse('case outcome has no unique active case')
                continue
            failed = [{'site': site['site'], 'member': member}
                      for site in sites.values() if site['case'] == name
                      for member, outcome in site['outcomes'].items() if outcome['state'] == 'fail']
            missing = [{'site': site['site'], 'member': member}
                       for site in sites.values() if site['case'] == name
                       for member in (site['members'] if site['members'] is not None else [None])
                       if member not in site['outcomes']]
            direct = data.get('directFailure')
            if (direct is not None and (not isinstance(direct, dict)
                                       or direct.get('kind') not in ('assertion', 'error', 'coverage'))):
                refuse('case reports an unsupported direct outcome')
            expected_state = 'fail' if failed or direct is not None else 'pass'
            if (data.get('state') != expected_state or data.get('failedSites') != failed
                    or data.get('missing') != missing):
                refuse('case outcome disagrees with its assertion observations')
            if missing and direct is None:
                refuse('case omitted declared assertion members')
            if any(set(site['starts']) != set(site['outcomes']) for site in sites.values() if site['case'] == name):
                refuse('case leaves a started assertion without an outcome')
            cases[name]['outcome'] = data
            active = None
            continue
        if event == 'assertion.suite.stop':
            stop = data
            if active is not None or any(item['outcome'] is None for item in cases.values()):
                refuse('suite stopped with an unfinished case population')
            observed = Counter(item['outcome']['state'] for item in cases.values() if item['outcome'])
            expected_counts = {'declared': len(cases), 'executed': sum(observed.values()),
                               'missing': len(cases) - sum(observed.values()),
                               'pass': observed['pass'], 'fail': observed['fail']}
            if any(type(data.get(key)) is not int or data[key] != value for key, value in expected_counts.items()):
                refuse('suite summary disagrees with typed case outcomes')
            if data.get('complete') is not True or data.get('issues') != []:
                refuse('suite did not claim complete structural evidence')
            continue
        refuse('unknown assertion event')

    if start is None or stop is None:
        refuse('required typed suite start or completion is missing')
    for site in sites.values():
        site['complete'] = (member_list(site['members']) and set(site['members']) == set(site['starts'])
                            == set(site['outcomes']))
        site['outcomes'] = list(site['outcomes'].values())
        del site['starts']
    return {'complete': not issues, 'issues': issues, 'start': start, 'summary': stop,
            'cases': [item['outcome'] for item in cases.values() if item['outcome']],
            'pendingCases': [item['name'] for item in cases.values() if item['started'] and item['outcome'] is None],
            'sites': list(sites.values())}
