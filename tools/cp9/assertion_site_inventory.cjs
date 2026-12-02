'use strict';

// Parse executable registrations with the parser bundled with the active Node.
// A site owns one comparison closure and one lexical invocation. A loop repeats
// that invocation with explicit members; a second call site is never an alias.
const fs = require('node:fs');
const crypto = require('node:crypto');
const acorn = require('internal/deps/acorn/acorn/dist/acorn');

function inventory(source) {
  const ast = acorn.parse(source, {ecmaVersion:'latest', sourceType:'script', locations:true});
  const nodes=[];
  function visit(node, parent=null) {
    if (!node || typeof node !== 'object') return;
    if (node.type) nodes.push({node,parent});
    for (const [key,value] of Object.entries(node)) {
      if (key==='loc') continue;
      if (Array.isArray(value)) for (const child of value) visit(child,node);
      else if (value && typeof value==='object') visit(value,node);
    }
  }
  visit(ast);
  const member=(node,name)=>node?.type==='MemberExpression' && !node.computed &&
    node.object.type==='Identifier' && node.property.type==='Identifier' && node.property.name===name;
  const sites=[];
  const ids=new Set(),bindings=new Set();
  for (const {node,parent} of nodes) {
    if (node.type!=='CallExpression' || !member(node.callee,'site') || node.callee.object.name!=='evidence') continue;
    const [id,,comparison]=node.arguments;
    if (parent?.type!=='VariableDeclarator' || parent.id.type!=='Identifier' ||
        id?.type!=='Literal' || typeof id.value!=='string' || !id.value ||
        comparison?.type!=='ArrowFunctionExpression' || comparison.body.type!=='CallExpression' ||
        comparison.body.callee.type!=='MemberExpression' || comparison.body.callee.computed ||
        comparison.body.callee.object.type!=='Identifier' || comparison.body.callee.object.name!=='assert' ||
        comparison.body.callee.property.type!=='Identifier') {
      throw new Error('site requires a literal id, one bound variable and a direct assertion closure at line '+node.loc.start.line);
    }
    if (ids.has(id.value)) throw new Error('duplicate assertion site registration: '+id.value);
    if (bindings.has(parent.id.name)) throw new Error('duplicate assertion site binding: '+parent.id.name);
    ids.add(id.value);bindings.add(parent.id.name);
    const comparisons=nodes.filter(item=>item.node.start>=comparison.start && item.node.end<=comparison.end &&
      item.node.type==='CallExpression' && item.node.callee.type==='MemberExpression' &&
      item.node.callee.object.type==='Identifier' && item.node.callee.object.name==='assert');
    if (comparisons.length!==1) throw new Error('one assertion comparison is required per site: '+id.value);
    const references=nodes.filter(item=>item.node.type==='Identifier' && item.node.name===parent.id.name && item.node!==parent.id);
    const calls=[];
    for (const reference of references) {
      const property=reference.parent;
      if (property?.type!=='MemberExpression' || property.object!==reference.node || property.computed ||
          !['check','at','members'].includes(property.property.name)) {
        throw new Error('assertion site handle must not be aliased: '+id.value);
      }
      const call=nodes.find(item=>item.node===property)?.parent;
      if (call?.type!=='CallExpression' || call.callee!==property) throw new Error('assertion site method must be called directly: '+id.value);
      if (property.property.name!=='members') calls.push(call);
    }
    if (calls.length!==1) throw new Error('assertion site must have exactly one lexical invocation: '+id.value+' ('+calls.length+')');
    const call=calls[0];
    sites.push({id:id.value,binding:parent.id.name,operator:comparison.body.callee.property.name,
      declaration:{line:node.loc.start.line,column:node.loc.start.column+1},
      comparison:{line:comparison.body.loc.start.line,column:comparison.body.loc.start.column+1,
        sha256:crypto.createHash('sha256').update(source.slice(comparison.start,comparison.end)).digest('hex')},
      invocation:{line:call.callee.property.loc.start.line,column:call.callee.property.loc.start.column+1,method:call.callee.property.name}});
  }
  return sites;
}

try {
  process.stdout.write(JSON.stringify(inventory(fs.readFileSync(process.argv[2], 'utf8'))));
} catch (error) {
  process.stderr.write(error.message+'\n');
  process.exitCode=1;
}
