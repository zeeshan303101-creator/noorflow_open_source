import { registerRootComponent } from 'expo';
import { installGlobalErrorHandler } from './src/utils/globalErrorHandler';

import App from './App';

installGlobalErrorHandler();

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
