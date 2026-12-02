'use strict';

// Case text and arbitrary assertion labels have no credit authority. A specific
// registered comparison must execute its exact instance population and fail.
function credit(observation,{intended,assertion,members,incidental={}}) {
  const refusal=(category,reason)=>({detected:false,category,reason});
  if (!observation.runtimeComplete) {
    const issues=observation.runtimeIssues||[];
    return refusal(issues.length&&issues.every(item=>item.code==='runtime-assertion-integrity')?'coverage':'harness',
      'independent runtime evidence: '+issues.map(item=>item.code+': '+item.message).join(' | '));
  }
  if (observation.protocolError) return refusal('harness',observation.protocolError);
  const evidence=observation.assertions;
  if (!evidence?.complete) return refusal('coverage','assertion evidence incomplete: '+(evidence?.issues||[]).join(' | '));
  const cases=evidence.cases.filter(item=>item.case===intended);
  if (cases.length!==1 || cases[0].state!=='fail') return refusal('not-failed','intended case did not fail: '+intended);
  const errors=evidence.cases.filter(item=>item.directFailure?.kind==='error');
  if (errors.length) return refusal('harness','fixture or case error: '+errors.map(item=>item.case+' ('+item.directFailure.errorName+')').join(' | '));
  const targets=evidence.sites.filter(item=>item.site===assertion && item.case===intended);
  if (targets.length!==1) return refusal('coverage','intended assertion site has no unique registration: '+assertion);
  const target=targets[0];
  if (!target.complete) return refusal(cases[0].directFailure?.kind==='assertion'?'wrong-assertion':'coverage','intended assertion site did not execute all its declared members: '+assertion);
  if (!Array.isArray(members) || !members.length || new Set(members).size!==members.length ||
      JSON.stringify(target.members)!==JSON.stringify(members)) return refusal('coverage','intended assertion membership differs from its explicit mutation contract: '+assertion);
  const failedMembers=target.outcomes.filter(item=>item.state==='fail').map(item=>item.member);
  if (!failedMembers.length) return refusal('wrong-assertion','a different comparison failed; intended assertion site passed: '+assertion);
  const failedCases=evidence.cases.filter(item=>item.state==='fail').map(item=>item.case);
  const undeclared=failedCases.filter(name=>name!==intended && !Object.hasOwn(incidental,name));
  if (undeclared.length) return refusal('undeclared','undeclared failing case(s): '+undeclared.join(' | '));
  if (observation.execution?.state!=='exited' || observation.execution.returnCode!==1) return refusal('harness','behavior mutant has no ordinary exit 1');
  return {detected:true,category:'detected',witness:{case:intended,site:assertion,
    comparison:target.declaration.comparison,invocation:target.declaration.invocation,
    members:target.members,failedMembers}};
}

function negativeControlVerdict(observation,name) {
  const no=reason=>({passed:false,reason});
  const expected={
    'fixture-throws-in-capture':{category:'harness',kind:'error',errorName:'RangeError',message:'controlled fixture abort'},
    'fixture-throws-assertion-error':{category:'wrong-assertion',kind:'assertion',errorName:'AssertionError',message:'controlled fixture AssertionError'},
    'unrelated-assertion-same-case':{category:'wrong-assertion',site:'star.scene-identity'},
    'fixture-timeout':{category:'harness',state:'timed-out'},
    'fixture-load-error':{category:'harness',kind:'error',errorName:'SyntaxError'},
  }[name];
  if (!expected) return no('control is outside the fixed harness-control population');
  if (observation.credit?.detected!==false || observation.credit.category!==expected.category) return no('control did not produce its specified refusal');
  if (observation.runtimeFailures?.length) return no('negative control has an unexpected independent runtime failure');
  if (name==='fixture-timeout') {
    const allowed=new Set(['runtime-exit-missing','runtime-execution-incomplete']);
    const codes=observation.runtimeIssues.map(item=>item.code);
    if (observation.execution.state!=='timed-out' || !codes.includes('runtime-exit-missing') ||
        !codes.includes('runtime-execution-incomplete') || codes.some(code=>!allowed.has(code)) ||
        !observation.assertions.pendingCases.includes('Real-Sky capture after an anchor change projects named catalogue stars for the new anchor')) {
      return no('timeout control lacks the expected active case and interrupted runtime');
    }
    return {passed:true};
  }
  if (!observation.runtimeComplete || !observation.assertions.complete || observation.execution.state!=='exited' || observation.execution.returnCode!==1) return no('control has an unrelated execution or evidence failure');
  const failed=observation.assertions.cases.filter(item=>item.state==='fail');
  const target=failed.find(item=>item.case==='Real-Sky capture after an anchor change projects named catalogue stars for the new anchor');
  if (!target) return no('specified control case did not fail');
  if (expected.site) {
    if (failed.length!==1 || target.directFailure!==null || target.failedSites.length!==1 ||
        target.failedSites[0].site!==expected.site || target.failedSites[0].member!=='once') return no('control failed a different comparison');
  } else {
    if (name!=='fixture-load-error' && failed.length!==1) return no('control failed an unrelated case');
    if (failed.some(item=>item.directFailure?.kind!==expected.kind || item.directFailure.errorName!==expected.errorName ||
        expected.message!==undefined && item.directFailure.message!==expected.message || item.failedSites.length)) return no('control failed through a different fixture observation');
  }
  return {passed:true};
}

module.exports={credit,negativeControlVerdict};
