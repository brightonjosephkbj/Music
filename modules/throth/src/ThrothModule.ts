import { NativeModule, requireNativeModule } from 'expo';

declare class ThrothModule extends NativeModule<{}> {}

export default requireNativeModule<ThrothModule>('Throth');
