// In-memory AsyncStorage for tests (official mock shipped with the package).
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);


// Gesture Handler's official test setup (charts use a pan gesture to scrub).
import 'react-native-gesture-handler/jestSetup';

// expo-audio is native: a player that records play() calls (the step test's metronome tick).
jest.mock('expo-audio', () => {
  const player = { play: jest.fn(), seekTo: jest.fn(() => Promise.resolve()), volume: 1 };
  return { useAudioPlayer: () => player, setAudioModeAsync: jest.fn(() => Promise.resolve()), __player: player };
});
