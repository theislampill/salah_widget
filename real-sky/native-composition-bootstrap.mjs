import {nativeCompositionSelectionSchema,NativeCompositionPublication,captureNativeSelectedFrame,captureNativeComposition} from './native-composition-selection.mjs';
import {installNativeCompositionBridge} from './native-composition-bridge.mjs';

// The real builder includes this module and the parent only in the preview
// bootstrap. Later hosts receive these exact exports through the document
// provider; no renderer constructs a second parent module or resets its owner.
const nativeCompositionSource=Object.freeze({nativeCompositionSelectionSchema,NativeCompositionPublication,captureNativeSelectedFrame,captureNativeComposition});

export function installNativeCompositionBootstrap(root,document){
 return installNativeCompositionBridge(root,document,nativeCompositionSource);
}
