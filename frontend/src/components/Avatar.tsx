import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {colors, radius} from '../theme';
import {avatarColor, initials} from '../utils/format';
import type {Author} from '../api/types';

/** Avatar placeholder: real image if present, else deterministic initials chip. */
export function Avatar({author, size = 44}: {author: Author; size?: number}) {
  const dim = {width: size, height: size, borderRadius: size / 2};

  if (author.avatar_url) {
    return <Image source={{uri: author.avatar_url}} style={[styles.base, dim]} />;
  }

  const seed = author.username ?? author.name ?? String(author.id);
  return (
    <View style={[styles.base, dim, {backgroundColor: avatarColor(seed)}]}>
      <Text style={[styles.initials, {fontSize: size * 0.36}]}>
        {initials(author.name, author.username)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
