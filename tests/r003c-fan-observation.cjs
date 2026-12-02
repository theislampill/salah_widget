'use strict';

const maskImage = 'radial-gradient(circle,#000 6%,rgba(0,0,0,.4) 30%,transparent 60%)';

// Retain declaration spelling before CSSOM merges the two mask namespaces.
// Skip opaque tokens and function/attribute contents. The engine parses each
// candidate declaration, the complete rewritten sheet, selectors and at-rules.
function isolateMaskLane(css, lane, marker, accepts) {
  const sourceName = /^(?:\s|\/\*[\s\S]*?\*\/)*((?:[-\w]|\\(?:[\da-fA-F]{1,6}(?:\r\n|[\t\n\f\r ])?|[^\r\n\f]))+)(?:\s|\/\*[\s\S]*?\*\/)*:/;
  const decodeName = name => name.replace(/\\([\da-fA-F]{1,6})(?:\r\n|[\t\n\f\r ])?|\\(.)/gs,
    (_, hex, literal) => literal ?? String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff))).toLowerCase();
  const lexical = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\(?:[\da-fA-F]{1,6}(?:\r\n|[\t\n\f\r ])?|[\s\S])|[()[\]{};]/g;
  let start = 0;
  let depth = 0;
  let valueBlocks = 0;
  let output = '';
  let changed = false;
  const emit = (end, delimiter) => {
    let text = css.slice(start, end);
    const match = delimiter === '{' ? null : sourceName.exec(text);
    if (match) {
      const name = decodeName(match[1]);
      if (/^(?:-webkit-)?mask(?:-image)?$/.test(name)) {
        changed = true;
        if (name.startsWith('-webkit-') !== lane.startsWith('-webkit-')) text = '';
        else if (accepts(text, name)) text += ';' + marker + ':present';
      }
    }
    output += text + delimiter;
    start = end + delimiter.length;
  };
  for (const token of css.matchAll(lexical)) {
    const value = token[0];
    if (value === '(' || value === '[') depth++;
    else if (value === ')' || value === ']') depth--;
    else if (!depth && value === '{' && (valueBlocks ||
        /^\s*--/.test(decodeName(css.slice(start, token.index).replace(/\/\*[\s\S]*?\*\//g, ''))) &&
        sourceName.test(css.slice(start, token.index)))) valueBlocks++;
    else if (!depth && valueBlocks && value === '}') valueBlocks--;
    else if (!depth && !valueBlocks && ['{', '}', ';'].includes(value)) emit(token.index, value);
  }
  emit(css.length, '');
  return changed ? output : null;
}

// Preserve DOM ancestry order so every box that can clip or composite the
// exposed fan participates, including wrappers outside the native card.
function ancestorElements(fan, named) {
  const names = new Map(Object.entries(named).map(([name, element]) => [element, name]));
  const elements = { fan };
  let extra = 0;
  for (let node = fan.parentElement; node; node = node.parentElement) {
    const role = names.get(node) ?? 'ancestor-' + (++extra);
    elements[role] = node;
    if (node === named.root) return elements;
  }
  throw new Error('unmeasured fan ancestry: the chain ended before the document element');
}

// Constructed/adopted sheets and imports have no bound declaration bytes
// here. Their CSSOM may already have coalesced the two mask property names.
function requireSheetProvenance(adopted, ordinary, mediaMatches, supports, importType) {
  const applies = sheet => !sheet.disabled && mediaMatches(sheet.media.mediaText || 'all');
  if ([...adopted].some(applies)) {
    throw new Error('unmeasured mask provenance: active document.adoptedStyleSheets has no bound declaration bytes');
  }
  for (const sheet of ordinary) {
    for (const rule of sheet.cssRules) {
      if (rule.type !== importType || !mediaMatches(rule.media.mediaText || 'all') ||
          (rule.supportsText && !supports(rule.supportsText))) continue;
      throw new Error('unmeasured mask provenance: active @import has no bound declaration bytes: ' + rule.href);
    }
  }
}

function assertBoundMaskRules(live, source) {
  function hasMask(rule) {
    return rule && (rule.style?.getPropertyValue('mask-image') || rule.style?.getPropertyValue('-webkit-mask-image') ||
      (rule.cssRules && [...rule.cssRules].some(hasMask)));
  }
  for (let i = 0; i < Math.max(live.length, source.length); i++) {
    if ((hasMask(live[i]) || hasMask(source[i])) && live[i]?.cssText !== source[i]?.cssText) {
      throw new Error('unmeasured mask provenance: live CSSOM mask rule differs from the bound declaration source');
    }
  }
}

// CSSOM's indexed property names vary by engine. Some readable governed
// properties are shorthands for the names it enumerates (e.g. position-x/y).
function measuredStyle(resolved) {
  const properties = new Set([...resolved, 'display', 'visibility', 'opacity', 'position', 'right', 'bottom',
    'box-sizing', 'box-shadow', '-webkit-locale', 'filter', 'mix-blend-mode', 'overflow-x', 'overflow-y', 'writing-mode']);
  const groups = {
    background: ['image', 'position', 'size', 'repeat', 'origin', 'clip', 'color', 'attachment'],
    transition: ['property', 'duration', 'delay', 'timing-function', 'behavior'],
    mask: ['image', 'mode', 'position', 'size', 'repeat', 'origin', 'clip', 'composite']
  };
  for (const [group, names] of Object.entries(groups)) {
    for (const name of names) {
      properties.add(group + '-' + name);
      if (group === 'mask') properties.add('-webkit-mask-' + name);
    }
  }
  return Object.fromEntries([...properties].filter(name => !name.startsWith('--'))
    .map(name => [name, resolved.getPropertyValue(name)]));
}

function observationChecks(mismatches, stage) {
  const mismatch = (label, detail, target = 'fan') => mismatches.push({ stage, target, label, detail });
  const difference = (actual, expected) => 'expected ' + expected + ', got ' + actual;
  return {
    mismatch,
    equals(actual, expected, label, target) {
      if (actual !== expected) mismatch(label, difference(actual, expected), target);
    },
    near(actual, expected, label, tolerance = .05, target) {
      if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
        mismatch(label, difference(actual, expected), target);
      }
    }
  };
}

function rootLanguage(authored) {
  try { return Intl.getCanonicalLocales(authored)[0] ?? null; }
  catch { return null; }
}

// A browsing context with no author sheets supplies independent shadow and
// language references. Neither value is reconstructed through all:revert.
function independentReference(document, assertUnchanged, language = 'en') {
  const frame = document.createElement('iframe');
  const writes = [];
  frame.setAttribute('aria-hidden','true');
  frame.style.cssText = 'position:fixed!important;left:-100000px!important;top:0!important;' +
    'width:325px!important;height:530px!important;border:0!important;visibility:hidden!important;pointer-events:none!important';
  const record = (stage,element,property,view) => {
    const row = {stage,property,cssText:element.style.cssText,value:element.style.getPropertyValue(property),
      priority:element.style.getPropertyPriority(property)};
    writes.push(row);
    const computed = view.getComputedStyle(element);
    row.shadow = computed.getPropertyValue('box-shadow').trim();
    row.locale = computed.getPropertyValue('-webkit-locale').trim();
    return row;
  };
  try {
    document.body.append(frame);
    assertUnchanged();
    const neutral = frame.contentDocument;
    const view = frame.contentWindow;
    if (!neutral?.documentElement || !view) throw new Error('neutral browsing context unavailable');
    neutral.documentElement.lang = language;
    const localeRow = record('neutral root language',neutral.documentElement,'-webkit-locale',view);
    const probe = neutral.createElement('div');
    neutral.body.append(probe);
    const specified = '0 18px 50px #0008';
    probe.style.setProperty('box-shadow',specified,'important');
    const shadowRow = record('independent box-shadow',probe,'box-shadow',view);
    if (!shadowRow.value || shadowRow.priority !== 'important' || !shadowRow.shadow || shadowRow.shadow === 'none') {
      throw new Error('independent box-shadow declaration was not preserved');
    }
    assertUnchanged();
    return {shadow:{specified,declared:shadowRow.value,priority:shadowRow.priority,computed:shadowRow.shadow,
      webkitComputed:view.getComputedStyle(probe).getPropertyValue('-webkit-box-shadow').trim()},
      locale:{language,computed:localeRow.locale},writes};
  } catch (error) {
    throw new Error('unmeasured reference calibration: ' + error.message + '; writes=' + JSON.stringify(writes),{cause:error});
  } finally { frame.remove(); }
}

function applyReferenceCalibration(target, desired, calibration) {
  if (target === 'card') {
    desired['box-shadow'] = calibration.shadow.computed;
    if (Object.hasOwn(desired,'-webkit-box-shadow')) desired['-webkit-box-shadow'] = calibration.shadow.webkitComputed;
  }
  if (target === 'root' && Object.hasOwn(desired,'-webkit-locale')) desired['-webkit-locale'] = calibration.locale.computed;
  return desired;
}

function observe({ phase, forced, maskImage, seed, generatedCss }, isolateMaskLane, ancestorElements, requireSheetProvenance, assertBoundMaskRules, measuredStyle, observationChecks,
  independentReference, applyReferenceCalibration, rootLanguage) {
  const html = document.documentElement;
  const atmo = document.querySelector('.c > .atmo');
  const fan = atmo.querySelector('div.anticrep');
  const card = atmo.parentElement;
  const elements = ancestorElements(fan, { atmo, card, body: document.body, root: html });
  const box = element => element.getBoundingClientRect().toJSON();
  const style = element => getComputedStyle(element);
  const value = (element, property) => style(element).getPropertyValue(property).trim();
  const mismatches = [];
  const unmeasuredInputs = [];
  let checks = observationChecks(mismatches, 'hidden');
  const exactStyle = (element, run) => {
    const original = element.getAttribute('style');
    try { return run(); }
    finally {
      if (original === null) element.removeAttribute('style');
      else element.setAttribute('style', original);
    }
  };
  function patched(declaration, change, run) {
    const before = declaration.cssText;
    try { change(declaration); return run(); }
    finally { declaration.cssText = before; }
  }
  const important = (element, name, specified) => element.style.setProperty(name, specified, 'important');
  const unique = '--r003c-' + crypto.randomUUID();
  const present = unique + '-present';
  CSS.registerProperty({ name: present, syntax: '*', inherits: false });
  function rules(list) {
    return [...list].flatMap(rule => [rule, ...(rule.cssRules ? rules(rule.cssRules) : [])]);
  }
  const sheets = () => [...document.styleSheets].filter(sheet => !sheet.disabled && matchMedia(sheet.media.mediaText || 'all').matches);
  const font = sheet => sheet.ownerNode?.id === 'webfont-css' && sheet.href && new URL(sheet.href).origin === 'https://fonts.googleapis.com';
  requireSheetProvenance(document.adoptedStyleSheets || [], sheets().filter(sheet => !font(sheet)),
    query => matchMedia(query).matches, condition => CSS.supports(condition), CSSRule.IMPORT_RULE);
  const offline = location.pathname.endsWith('/offline.html');
  const final = [...document.head.querySelectorAll(':scope > style, :scope > link[rel~="stylesheet"]')].at(-1);
  const bound = offline ? final?.tagName === 'STYLE' && final.textContent === generatedCss :
    final?.tagName === 'LINK' && new URL(final.href).origin === location.origin &&
    new URL(final.href).pathname === '/real-sky/native-sky.css';
  const binding = { inventory: document.querySelectorAll('link[rel~="stylesheet"]').length,
    bound: !!bound, active: !!(bound && final.sheet && sheets().includes(final.sheet)), hideMatched: false, hideImportant: false };
  const inlineOrBound = sheet => {
    const node = sheet.ownerNode;
    if (node?.tagName === 'STYLE') return node.textContent;
    if (node === final && bound) return generatedCss;
    if (binding.inventory === (offline ? 1 : 2) && binding.bound) throw new Error('unmeasured stylesheet source');
    // The independent stylesheet binding or inventory already failed.
    return null;
  };
  const inspectableRules = sheet => [...sheet.cssRules].filter(rule => rule.type !== CSSRule.IMPORT_RULE);
  // A live sheet can be edited through CSSOM while its owning node retains
  // the original text. Compare the two native parses before projecting either
  // lane; a rule with no counterpart in the source cannot supply provenance.
  function boundMaskSources() {
    const inputs = [];
    for (const sheet of sheets().filter(item => !font(item))) {
      const css = inlineOrBound(sheet);
      if (css === null) continue;
      const parsed = new CSSStyleSheet();
      parsed.replaceSync(css);
      assertBoundMaskRules(inspectableRules(sheet), inspectableRules(parsed));
      inputs.push({ sheet, css });
    }
    return inputs;
  }
  const maskSources = boundMaskSources();
  function maskLane(lane) {
    const restores = [];
    const parser = document.createElement('div').style;
    const rewrite = css => isolateMaskLane(css, lane, present, (declaration, name) => {
      parser.cssText = declaration;
      return !!parser.getPropertyValue(name);
    });
    // Preserve the real stylesheet's cascade position, at-rule ancestry,
    // selector specificity and document inheritance. Only declaration blocks
    // changed by the lane projection need to be exchanged.
    const exchange = (original, replacement) => {
      const before = original.cssText;
      restores.push(() => { original.cssText = before; });
      original.cssText = replacement;
    };
    try {
      for (const { sheet, css } of maskSources) {
        const projected = rewrite(css);
        if (projected === null) continue;
        const parsed = new CSSStyleSheet();
        parsed.replaceSync(projected);
        const before = rules(inspectableRules(sheet));
        const after = rules(inspectableRules(parsed));
        if (before.length !== after.length) throw new Error('unmeasured mask provenance: live/source rule counts differ');
        for (const [i, rule] of before.entries()) {
          const next = after[i];
          if (rule.type !== next.type || rule.selectorText !== next.selectorText) {
            throw new Error('unmeasured mask provenance: live/source rule association differs');
          }
          if (rule.style && (next.style.getPropertyValue(present) ||
              rule.style.getPropertyValue('mask-image') || rule.style.getPropertyValue('-webkit-mask-image'))) {
            exchange(rule.style, next.style.cssText);
          }
        }
      }
      for (const element of Object.values(elements)) {
        const inline = element.getAttribute('style');
        const projected = inline && rewrite(inline);
        if (projected) {
          restores.push(() => element.setAttribute('style', inline));
          element.setAttribute('style', projected);
        }
      }
      return { present: value(fan, present) === 'present', value: value(fan, lane) };
    } finally {
      for (const restore of restores.reverse()) restore();
    }
  }
  // Compute the requested declaration on the actual element, in its original
  // inherited/custom-property and layout context. Only this diagnostic read
  // suppresses an opacity transition, so its instantaneous value is decisive.
  function realise(stage) {
    if (!seed?.property || (seed.kind && seed.kind !== 'property') || (seed.stage || 'exposed') !== stage) return null;
    const { id, property, value: specified, target = 'fan' } = seed;
    const element = elements[target];
    if (!element) throw new Error('unmeasured seed target ' + target);
    const matches = [element.style, ...sheets().filter(sheet => !font(sheet)).flatMap(sheet =>
      rules(sheet.cssRules).map(rule => rule.style).filter(Boolean))]
      .filter(declaration => declaration.getPropertyValue('--r003c-seed').trim() === id);
    const consumer = property === '--anticrep' ? {name:'opacity',target:'fan',unit:'number'} :
      property === '--antix' ? {name:'center-x',target:'fan',unit:'css-px'} : null;
    const read = () => {
      const raw = value(element,property);
      if (!consumer) return {raw};
      const rectangle = consumer.name === 'center-x' ? box(fan) : null;
      const used = consumer.name === 'opacity' ? Number(value(fan,'opacity')) :
        rectangle.x + rectangle.width / 2 - box(atmo).x;
      return {raw,used};
    };
    return exactStyle(fan, () => exactStyle(element, () => {
      if (!property.startsWith('transition')) important(element, 'transition', 'none');
      if (consumer) important(fan,'transition','none');
      const actual = read();
      const supported = CSS.supports(property, specified);
      const requested = exactStyle(element, () => {
        important(element, property, specified);
        return read();
      });
      const withoutSeed = matches.length === 1 ? patched(matches[0], declaration => declaration.removeProperty(property),
        read) : null;
      return { id, property, target, stage, specified, actual:actual.raw,requested:requested.raw,
        withoutSeed:withoutSeed?.raw ?? null,supported,markerFound:matches.length === 1,markerCount:matches.length,
        ...(consumer ? {consumer:{...consumer,actual:actual.used,requested:requested.used,withoutSeed:withoutSeed?.used ?? null}} : {}) };
    }));
  }
  // Mark a generated display declaration and let the browser resolve rule
  // applicability (including @media, @supports, layers and selector lists).
  // The private property is non-inherited, so an ancestor match cannot count.
  function hideRules() {
    if (!binding.active) return [];
    return rules(final.sheet.cssRules).filter(rule => {
      const display = rule.style?.getPropertyValue('display');
      if (!display || !rule.selectorText) return false;
      return patched(rule.style, declaration => declaration.setProperty(present, 'present', 'important'), () =>
        value(fan, present) === 'present' && exactStyle(fan, () => {
          important(fan, 'display', display);
          return value(fan, 'display') === 'none';
        }));
    });
  }
  // A :where() suffix preserves each selector's specificity. Split only at
  // top-level commas; functional pseudo-classes can contain selector lists.
  function excludeFan(selector, attr) {
    const exclusion = ':where(:not([' + attr + ']))';
    let depth = 0;
    let start = 0;
    let pseudo = -1;
    const parts = [];
    const finish = end => {
      const offset = pseudo === -1 ? end : pseudo;
      const prefix = selector.slice(start, offset);
      parts.push((pseudo === -1 ? prefix.trimEnd() : prefix) + exclusion + selector.slice(offset, end));
      start = end + 1;
      pseudo = -1;
    };
    const tokens = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\[\s\S]|::|:(?:before|after|first-line|first-letter)\b|[()[\],]/gi;
    for (const match of selector.matchAll(tokens)) {
      if (match[0] === '(' || match[0] === '[') depth++;
      else if (match[0] === ')' || match[0] === ']') depth--;
      else if (!depth && match[0] === ',') finish(match.index);
      else if (!depth && match[0].startsWith(':') && pseudo < 0) pseudo = match.index;
    }
    finish(selector.length);
    return parts.join(',');
  }
  const expected = {
    position: 'absolute', left: 'var(--antix,50%)', top: '122%', width: '560px', height: '560px',
    transform: 'translate(-50%,-50%)', visibility: 'visible', 'writing-mode': 'horizontal-tb', opacity: forced ? '.64' : '0', 'box-sizing': 'border-box',
    filter: 'blur(5px)', 'mix-blend-mode': 'screen', transition: 'opacity 1.6s',
    background: 'repeating-conic-gradient(from 168deg,rgba(255,238,222,0) 0deg,' +
      'rgba(255,238,222,.12) 2.6deg,rgba(255,238,222,0) 6.5deg,rgba(255,238,222,0) 15deg)',
    'mask-image': maskImage
  };
  const snapshot = element => measuredStyle(style(element));
  // These inputs have multiple equivalent computed representations. The A1
  // border box and oriented corner points below measure their composed effect.
  const geometryInput = /^(?:(?:-webkit-)?(?:transform(?:-origin|-box)?|perspective-origin)|translate|rotate|scale|(?:min-|max-)?(?:width|height|inline-size|block-size)|left|top|inset-(?:inline|block)-start)$/;
  const unchanged = Object.fromEntries(Object.entries(elements).map(([target,element]) =>
    [target,{style:snapshot(element),box:box(element)}]));
  const assertUnchanged = () => {
    for (const [target,element] of Object.entries(elements)) {
      const actual = {style:snapshot(element),box:box(element)};
      if (JSON.stringify(actual) !== JSON.stringify(unchanged[target])) {
        throw new Error('independent reference frame perturbed ' + target);
      }
    }
  };
  const canonicalLanguage = rootLanguage(html.lang);
  const calibration = independentReference(document,assertUnchanged,canonicalLanguage === 'en' ? html.lang : 'en');
  calibration.language = {authored:html.lang,canonical:canonicalLanguage,expected:'en'};
  calibration.referenceWrites = [];
  function writeReference(element,name,specified,target,step = name) {
    important(element,name,specified);
    if (!['card','root'].includes(target)) return;
    const row = {target,step,cssText:element.style.cssText,value:element.style.getPropertyValue(name),
      priority:element.style.getPropertyPriority(name)};
    calibration.referenceWrites.push(row);
    row.shadow = value(element,'box-shadow');
    row.locale = value(element,'-webkit-locale');
  }
  calibration.shadow.singleProperty = exactStyle(card, () => {
    writeReference(card,'box-shadow',calibration.shadow.specified,'card','single-property box-shadow');
    return value(card,'box-shadow');
  });
  if (calibration.shadow.singleProperty !== calibration.shadow.computed) {
    throw new Error('unmeasured reference calibration: independent and single-property shadow disagree; ' + JSON.stringify(calibration));
  }
  function referenceStyle(element, declarations, target = 'fan') {
    return exactStyle(element, () => {
      writeReference(element, 'all', 'revert', target);
      writeReference(element, 'direction', 'revert', target);
      writeReference(element, 'unicode-bidi', 'revert', target);
      for (const [name, specified] of Object.entries(declarations)) writeReference(element, name, specified, target);
      return applyReferenceCalibration(target,snapshot(element),calibration);
    });
  }
  function fanStyle(display) {
    const checks = observationChecks(mismatches, display === 'none' ? 'hidden' : 'exposed');
    const actual = snapshot(fan);
    const desired = referenceStyle(fan, { ...expected, display,
      ...(card.classList.contains('paused') ? { 'animation-play-state': 'paused' } : {}) });
    const governed = /^(?:display|visibility|opacity|position|right|bottom|box-sizing|filter|mix-blend-mode|overflow-[xy]|writing-mode|(?:-webkit-)?mask-.+|background-.+|transition-.+)$/;
    for (const name of Object.keys(actual)) {
      if (geometryInput.test(name) || actual[name] === desired[name]) continue;
      if (governed.test(name)) checks.equals(actual[name], desired[name], 'computed ' + name);
      else unmeasuredInputs.push({ target: 'fan', name, actual: actual[name], reference: desired[name] });
    }
    return { actual, desired };
  }
  function measuredPublication() {
    const cardScalar = card.style.getPropertyValue('--anticrep').trim();
    const cardX = card.style.getPropertyValue('--antix').trim();
    // Pin the native JS publisher. Custom properties on descendants can use
    // CSS math and aliases; opacity and the A1 box observe their meaning.
    checks.near(cardScalar === '' ? NaN : Number(cardScalar), forced ? .64 : 0, 'published --anticrep', .00001, 'card');
    checks.near(cardX.endsWith('%') ? Number(cardX.slice(0, -1)) : NaN, 24.6, 'published --antix', .05, 'card');
    return { cardScalar, cardX, scalar: value(fan, '--anticrep'), x: value(fan, '--antix') };
  }
  const clipRect = (a,b) => {
    const left = Math.max(a.left,b.left), top = Math.max(a.top,b.top);
    return { left, top, right: Math.min(a.right,b.right), bottom: Math.min(a.bottom,b.bottom) };
  };
  function ancestry() {
    const ancestors = {};
    const viewport = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    let intersection = clipRect(box(fan), viewport);
    let opacity = Number(value(fan, 'opacity'));
    for (const [target, element] of Object.entries(elements).slice(1)) {
      const rectangle = box(element);
      const inspected = ['display','visibility','content-visibility','opacity','filter','backdrop-filter',
        'clip','clip-path','mask-image','mask-border-source','-webkit-mask-box-image-source','mix-blend-mode',
        'overflow-x','overflow-y','transform','translate','rotate','scale','perspective','contain','isolation',
        'writing-mode', 'border-inline-start-width'];
      const properties = Object.fromEntries(inspected.map(name => [name,value(element,name)]));
      const hasBox = element.getClientRects().length !== 0;
      ancestors[target] = { box: rectangle, hasBox, ...properties };
      // display:contents keeps inheritance and selector matching but produces
      // no principal box to clip or composite. Descendant computed visibility,
      // opacity, geometry and intersections remain independently observed.
      if (target.startsWith('ancestor-') && properties.display === 'contents' && !hasBox) continue;
      checks.equals(properties.visibility, 'visible', target + ' visibility', target);
      checks.near(Number(properties.opacity), 1, target + ' opacity', .00001, target);
      opacity *= Number(properties.opacity);
      if (['atmo', 'card'].includes(target) &&
          (!hasBox || rectangle.width <= 0 || rectangle.height <= 0)) {
        checks.mismatch(target + ' participating ancestor box', JSON.stringify(rectangle), target);
      }
      const neutral = {'content-visibility':'visible',filter:'none','backdrop-filter':'none',clip:'auto',
        'clip-path':'none','mask-image':'none','mask-border-source':'none','-webkit-mask-box-image-source':'none',
        'mix-blend-mode': target === 'atmo' ? 'screen' : 'normal',perspective:'none',contain:'none',isolation:'auto'};
      for (const [name, wanted] of Object.entries(neutral)) {
        if (CSS.supports(name,wanted)) checks.equals(properties[name], wanted, target + ' ' + name, target);
      }
      checks.equals(properties['writing-mode'], 'horizontal-tb', target + ' writing-mode', target);
      checks.equals(properties['border-inline-start-width'], target === 'card' ? '1px' : '0px', target + ' border-inline-start-width', target);
      if (['atmo','card'].includes(target)) {
        checks.equals(properties['overflow-x'], 'hidden', target + ' overflow-x', target);
        checks.equals(properties['overflow-y'], 'hidden', target + ' overflow-y', target);
      }
      if (properties['overflow-x'] !== 'visible') {
        intersection.left = Math.max(intersection.left, rectangle.left);
        intersection.right = Math.min(intersection.right, rectangle.right);
      }
      if (properties['overflow-y'] !== 'visible') {
        intersection.top = Math.max(intersection.top, rectangle.top);
        intersection.bottom = Math.min(intersection.bottom, rectangle.bottom);
      }
    }
    return { ancestors, viewport, intersection, effectiveOpacity:opacity };
  }
  // Compare the rest of each engine's exposed properties, including inputs
  // introduced after this instrument was written. The calibration states the
  // native container styles in CSS; the engine resolves them on each actual
  // element with its published theme variables and inherited font intact.
  // A discrepancy outside the governed measurements needs separate evidence.
  function checkAncestorInputs() {
    const universal = { 'box-sizing': 'border-box' };
    const page = { ...universal, margin: '0', background: 'transparent' };
    const cardCSS = { ...universal, position: 'relative', width: '325px', height: '530px', padding: '15px',
      'border-radius': '28px', border: '1px solid color-mix(in srgb,var(--accent) 30%,transparent)',
      'box-shadow': '0 18px 50px #0008', color: 'var(--text)', overflow: 'hidden', background: '#273445' };
    if (matchMedia('(prefers-reduced-motion:no-preference)').matches) {
      cardCSS.transition = ['--g1','--g2','--g3','--accent','--accent2','--text','--glow','--horizon',
        '--sunx','--suny','--sunvx','--sunvy'].map(name => name + ' 1.1s linear').join(',');
    }
    if (card.classList.contains('fast')) cardCSS.transition = 'none';
    const atmoCSS = { ...universal, position: 'absolute', inset: '0', 'z-index': '0', 'pointer-events': 'none',
      overflow: 'hidden', 'border-radius': '28px', 'mix-blend-mode': 'screen' };
    if (card.classList.contains('paused')) {
      cardCSS['animation-play-state'] = 'paused';
      atmoCSS['animation-play-state'] = 'paused';
    }
    if (card.classList.contains('fast')) atmoCSS.transition = 'none';
    const references = { root: page, body: { ...page, color: '#fff7df', font: '14px var(--font-body)',
      'font-optical-sizing': 'auto', '-webkit-font-smoothing': 'antialiased', '-moz-osx-font-smoothing': 'grayscale' },
      card: cardCSS, atmo: atmoCSS };
    for (const [target, element] of Object.entries(elements).slice(1)) {
      const extra = !Object.hasOwn(references, target);
      const actual = snapshot(element);
      let declarations = references[target];
      if (extra) {
        declarations = { ...universal };
        if (actual.display === 'contents' && !element.getClientRects().length) declarations.display = 'contents';
        else if (actual['overflow-x'] === 'visible' && actual['overflow-y'] === 'visible') {
          // A visible-overflow wrapper can have a zero used size while its
          // descendants retain their measured positions and visible area.
          declarations.width = actual.width;
          declarations.height = actual.height;
        }
      }
      const desired = referenceStyle(element, declarations, target);
      if (target === 'card') checks.equals(actual['box-shadow'],desired['box-shadow'],'card box-shadow','card');
      for (const name of Object.keys(actual)) {
        // Geometry, composed orientation and viewport intersection are
        // measured with boxes and corner points, independent of syntax.
        if ((!extra && geometryInput.test(name)) || actual[name] === desired[name] ||
            target === 'card' && ['box-shadow','-webkit-box-shadow'].includes(name)) continue;
        unmeasuredInputs.push({ target, name, actual: actual[name], reference: desired[name] });
      }
    }
  }
  function corners() {
    const before = snapshot(fan);
    const points = [];
    for (const [left, top] of [[0,0],[100,0],[0,100],[100,100]]) {
      const point = document.createElement('i');
      point.style.cssText = 'all:initial!important;display:block!important;position:absolute!important;' +
        'width:0!important;height:0!important;left:' + left + '%!important;top:' + top + '%!important';
      fan.append(point);
      try {
        const rect = box(point);
        points.push({ x: rect.x, y: rect.y });
        const after = snapshot(fan);
        if (Object.keys(before).some(name => before[name] !== after[name])) {
          throw new Error('unmeasured oriented geometry: point probe changed fan style');
        }
      } finally { point.remove(); }
    }
    return points;
  }
  const explicit = phase === 'explicit class';
  checks.equals(html.classList.contains('webfonts'), phase === 'loader applied', 'root font class at entry', 'root');
  if (explicit) html.classList.add('webfonts');
  const restores = [];
  try {
    checks.equals(calibration.language.canonical,'en','root language','root');
    checks.equals(binding.inventory, offline ? 1 : 2, 'stylesheet inventory', 'document');
    checks.equals(binding.bound, true, 'generated sheet binding', 'document');
    checks.equals(binding.active, true, 'generated sheet active on screen', 'document');
    const hiddenBox = box(fan);
    const {actual,desired} = fanStyle('none');
    const hidden = { box:hiddenBox, display:actual.display, opacity:actual.opacity, visibility:actual.visibility,
      transform:actual.transform, ...measuredPublication(), ancestors:ancestry().ancestors, style:actual };
    checks.equals(hidden.display, 'none', 'B computed display');
    checks.near(hidden.box.width, 0, 'B box width');
    checks.near(hidden.box.height, 0, 'B box height');
    const lanes = {};
    for (const lane of ['-webkit-mask-image','mask-image']) {
      lanes[lane] = maskLane(lane);
      checks.equals(lanes[lane].present, true, 'authored compatibility lane ' + lane);
      if (lanes[lane].present) checks.equals(lanes[lane].value, desired['mask-image'], 'authored mask lane ' + lane);
    }
    const result = { phase, hidden, binding, lanes, realisation: realise('hidden'), mismatches, unmeasuredInputs, calibration };
    const hide = hideRules();
    binding.hideMatched = hide.length > 0;
    checks.equals(binding.hideMatched, true, 'active generated hide group', 'document');
    if (!hide.length) return result;
    binding.hideImportant = hide.some(rule => rule.style.getPropertyPriority('display') === 'important');
    checks.equals(binding.hideImportant, true, 'generated hide declaration priority', 'document');

    const attr = 'data-' + unique.slice(2);
    fan.setAttribute(attr, '');
    restores.push(() => fan.removeAttribute(attr));
    for (const rule of hide) {
      const owner = rule.parentRule || rule.parentStyleSheet;
      const index = [...owner.cssRules].indexOf(rule) + 1;
      const selector = excludeFan(rule.selectorText, attr);
      const display = rule.style.getPropertyValue('display');
      const priority = rule.style.getPropertyPriority('display');
      const before = rule.style.cssText;
      // Keep any other declarations in this rule effective on the fan. Move
      // only display into a sibling at the same cascade position, excluding
      // the diagnostic element and preserving each selector's specificity.
      owner.insertRule(selector + '{}', index);
      const substitute = owner.cssRules[index];
      restores.push(() => {
        rule.style.cssText = before;
        owner.deleteRule([...owner.cssRules].indexOf(substitute));
      });
      substitute.style.setProperty('display', display, priority);
      rule.style.removeProperty('display');
    }
    checks = observationChecks(mismatches, 'exposed');
    const exposed = { box:box(fan), card:box(card), atmo:box(atmo), display:value(fan,'display'),
      visibility:value(fan,'visibility'), opacity:value(fan,'opacity'), transform:value(fan,'transform'),
      mask:value(fan,'mask-image'), ...ancestry() };
    checks.equals(exposed.display, 'block', 'A1 computed display');
    checks.equals(exposed.visibility,'visible','A1 visibility');
    checks.near(Number(exposed.opacity), forced ? .64 : 0, 'A1 computed opacity', .00001);
    checks.near(exposed.effectiveOpacity, forced ? .64 : 0, 'A1 effective opacity', .00001);
    checks.near(exposed.card.width,325,'card width', .05, 'card');
    checks.near(exposed.card.height,530,'card height', .05, 'card');
    checks.near(exposed.card.x,0,'card viewport x', .05, 'card');
    checks.near(exposed.card.y,0,'card viewport y', .05, 'card');
    checks.near(exposed.atmo.x - exposed.card.x,1,'atmosphere inset x', .05, 'atmo');
    checks.near(exposed.atmo.y - exposed.card.y,1,'atmosphere inset y', .05, 'atmo');
    checks.near(exposed.atmo.width,323,'atmosphere padding width', .05, 'atmo');
    checks.near(exposed.atmo.height,528,'atmosphere padding height', .05, 'atmo');
    checks.near(exposed.box.width,560,'used fan width');
    checks.near(exposed.box.height,560,'used fan height');
    const centerX = exposed.box.x + exposed.box.width / 2 - exposed.atmo.x;
    const centerY = exposed.box.y + exposed.box.height / 2 - exposed.atmo.y;
    checks.near(centerX,79.46,'fan center x');
    checks.near(centerY,644.16,'fan center y');
    exposed.corners = corners();
    for (const [i,point] of exposed.corners.entries()) {
      checks.near(point.x - exposed.atmo.x,79.46 + (i % 2 ? 280 : -280),'horizontal centering translation');
      checks.near(point.y - exposed.atmo.y,644.16 + (i >= 2 ? 280 : -280),'vertical centering translation');
    }
    const { left,right,top,bottom } = exposed.intersection;
    checks.equals(right > left && bottom > top,true,'clipped fan intersects viewport');
    // The verified canonical mask's terminal transparent stop is at 60% of
    // the farthest-corner radius. Never extract a percentage from serialized CSS.
    const cutoff = exposed.mask === desired['mask-image'] ?
      centerY - Math.hypot(exposed.box.width / 2,exposed.box.height / 2) * .6 : null;
    checks.near(cutoff,406.57,'unblurred mask cutoff');
    exposed.style = fanStyle('block').actual;
    const realisation = result.realisation ?? realise('exposed');
    // Observe generated content on every governed element. Unexpected
    // generated boxes require paint measurement beyond this geometry control.
    for (const [role, element] of Object.entries(elements)) {
      for (const pseudo of ['::before', '::after']) {
        const content = getComputedStyle(element, pseudo).content;
        if (!['none', 'normal'].includes(content)) {
          throw new Error('unmeasured generated content: ' + role + pseudo + ' ' + content);
        }
      }
    }
    if (fan.children.length || fan.textContent.trim()) throw new Error('unmeasured fan child content');
    checkAncestorInputs();
    if (!mismatches.length && unmeasuredInputs.length) {
      throw new Error('unmeasured presentation inputs: ' + JSON.stringify(unmeasuredInputs.slice(0, 8)));
    }
    return Object.assign(result, { exposed, centerX, centerY, cutoff, realisation });
  } catch (error) {
    throw new Error(error.message + '; reference calibration=' + JSON.stringify(calibration),{cause:error});
  } finally {
    for (const restore of restores.reverse()) restore();
    if (explicit) html.classList.remove('webfonts');
  }
}

// Both protocol adapters serialize a single standalone function. Embed only
// these checked-in function bodies; sample data is passed as an argument.
const helpers = [isolateMaskLane, ancestorElements, requireSheetProvenance, assertBoundMaskRules, measuredStyle, observationChecks,
  independentReference, applyReferenceCalibration, rootLanguage];
const browserChecks = Function('return function browserChecks(args) { return (' + observe.toString() +
  ')(args, ' + helpers.map(fn => '(' + fn.toString() + ')').join(', ') + '); }')();

module.exports = { ancestorElements, assertBoundMaskRules, browserChecks, isolateMaskLane, maskImage, measuredStyle, observationChecks, requireSheetProvenance,
  independentReference, applyReferenceCalibration, rootLanguage };
