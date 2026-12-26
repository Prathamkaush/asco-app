import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAppStore } from './createStore';
export const useStore = createAppStore(AsyncStorage);
