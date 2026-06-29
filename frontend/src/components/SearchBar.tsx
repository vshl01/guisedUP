import React, {useRef, useState} from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import {colors, radius, shadow, spacing, type} from '../theme';
import {springConfig} from '../utils/animations';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  searching: boolean;
}

export function SearchBar({value, onChangeText, onSubmit, onClear, searching}: Props) {
  const [focused, setFocused] = useState(false);
  const focus = useRef(new Animated.Value(0)).current;

  const animateFocus = (to: number) => {
    Animated.spring(focus, {...springConfig, toValue: to, useNativeDriver: false}).start();
  };

  const borderColor = focus.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.border, colors.accent],
  });
  const scale = focus.interpolate({inputRange: [0, 1], outputRange: [1, 1.012]});

  return (
    <View style={styles.wrap}>
      <Animated.View
        style={[
          styles.field,
          focused && shadow.soft,
          {borderColor, transform: [{scale}]},
        ]}>
        <SearchIcon active={focused} />
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          onFocus={() => {
            setFocused(true);
            animateFocus(1);
          }}
          onBlur={() => {
            setFocused(false);
            animateFocus(0);
          }}
          placeholder="Try “funny travel stories from last week”"
          placeholderTextColor={colors.faint}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searching ? (
          <ActivityIndicator size="small" color={colors.accent} />
        ) : value.length > 0 ? (
          <Pressable onPress={onClear} hitSlop={10} accessibilityLabel="Clear search">
            <View style={styles.clear}>
              <View style={styles.clearLine} />
              <View style={[styles.clearLine, styles.clearLineCross]} />
            </View>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

function SearchIcon({active}: {active: boolean}) {
  const tint = active ? colors.accent : colors.muted;
  return (
    <View style={styles.icon}>
      <View style={[styles.iconCircle, {borderColor: tint}]} />
      <View style={[styles.iconHandle, {backgroundColor: tint}]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {paddingHorizontal: spacing(4), paddingBottom: spacing(3)},
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: spacing(4),
    height: 48,
    gap: spacing(2.5),
  },
  input: {flex: 1, ...type.body, color: colors.ink, padding: 0},
  icon: {width: 16, height: 16, justifyContent: 'center', alignItems: 'center'},
  iconCircle: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1.8,
    borderColor: colors.muted,
  },
  iconHandle: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 6,
    height: 1.8,
    backgroundColor: colors.muted,
    transform: [{rotate: '45deg'}],
  },
  clear: {width: 16, height: 16, justifyContent: 'center', alignItems: 'center'},
  clearLine: {position: 'absolute', width: 13, height: 1.6, backgroundColor: colors.faint, transform: [{rotate: '45deg'}]},
  clearLineCross: {transform: [{rotate: '-45deg'}]},
});
