/**
 * Guised Up — mobile app entry point.
 * Scope for this take-home is a single screen: the Real Connections Feed.
 *
 * @format
 */
import React from 'react';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {FeedScreen} from './src/screens/FeedScreen';

function App() {
  return (
    <SafeAreaProvider>
      <FeedScreen />
    </SafeAreaProvider>
  );
}

export default App;
