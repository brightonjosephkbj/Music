import { registerWebModule, NativeModule } from 'expo';

class ThrothModule extends NativeModule<{}> {}

export default registerWebModule(ThrothModule, 'ThrothModule');
