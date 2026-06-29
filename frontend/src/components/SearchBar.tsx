import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import {colors, radius, spacing, type} from '../theme';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  searching: boolean;
}

export function SearchBar({value, onChangeText, onSubmit, onClear, searching}: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.field}>
        <SearchIcon />
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          placeholder="Try “funny travel stories from last week”"
          placeholderTextColor={colors.faint}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searching ? (
          <ActivityIndicator size="small" color={colors.muted} />
        ) : value.length > 0 ? (
          <Pressable onPress={onClear} hitSlop={10} accessibilityLabel="Clear search">
            <View style={styles.clear}>
              <View style={styles.clearLine} />
              <View style={[styles.clearLine, styles.clearLineCross]} />
            </View>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function SearchIcon() {
  return (
    <View style={styles.icon}>
      <View style={styles.iconCircle} />
      <View style={styles.iconHandle} />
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
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing(4),
    height: 46,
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
