import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installNativeCompositionBootstrap} from '../../real-sky/native-composition-bootstrap.mjs';
import * as parent from '../../real-sky/native-composition-selection.mjs';

function venue(){const root={},document={defaultView:root};root.document=document;return {root,document};}

test('bootstrap retains the exact parent exports in one current document provider',()=>{
 const {root,document}=venue(),api=installNativeCompositionBootstrap(root,document);
 assert.ok(api);assert.equal(api.current(),true);assert.equal(root.SalahNativeComposition,api);
 assert.equal(api.NativeCompositionPublication,parent.NativeCompositionPublication);
 assert.equal(api.captureNativeSelectedFrame,parent.captureNativeSelectedFrame);
 assert.equal(api.captureNativeComposition,parent.captureNativeComposition);
 assert.equal(api.schema,parent.nativeCompositionSelectionSchema);
 assert.equal(Object.isFrozen(api.sourceAPI),true);
 assert.equal(installNativeCompositionBootstrap(root,document),api);
 assert.equal(api.allocateSolarSurfaceOwner('preview'),'selected-preview-1');
 assert.equal(api.allocateSolarSurfaceOwner('refined'),'selected-refined-2');
});

test('a conflicting or stale bootstrap refuses without replacing its original provider',()=>{
 const first=venue(),conflict=Object.freeze({unrelated:true});
 Object.defineProperty(first.root,'SalahNativeComposition',{value:conflict});
 assert.equal(installNativeCompositionBootstrap(first.root,first.document),null);
 assert.equal(first.root.SalahNativeComposition,conflict);
 const second=venue(),api=installNativeCompositionBootstrap(second.root,second.document);
 second.root.document={defaultView:second.root};
 assert.equal(api.current(),false);
 assert.equal(installNativeCompositionBootstrap(second.root,second.root.document),null);
 assert.equal(second.root.SalahNativeComposition,api);
});
