import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {colors, radius, shadow} from '../theme';
import {avatarColor, avatarColorAlt, initials} from '../utils/format';
import type {Author} from '../api/types';

/**
 * Avatar placeholder: real image if present, else a deterministic initials chip.
 * The chip carries a soft two-tone tint and a thin paper-colored ring so it
 * reads as a considered element, not a flat default.
 */
export function Avatar({author, size = 46}: {author: Author; size?: number}) {
  const dim = {width: size, height: size, borderRadius: size / 2};

  if (author.avatar_url) {
    return (
      <View style={[styles.ring, dim, shadow.soft]}>
        <Image source={{uri: author.avatar_url}} style={[styles.base, dim]} />
      </View>
    );
  }

  const seed = author.username ?? author.name ?? String(author.id);
  const base = avatarColor(seed);
  const alt = avatarColorAlt(seed);

  return (
    <View style={[styles.ring, dim, shadow.soft]}>
      <View style={[styles.base, dim, {backgroundColor: base}]}>
        {/* Soft highlight to fake top-left light, giving the chip depth. */}
        <View
          style={[
            styles.highlight,
            {width: size, height: size, backgroundColor: alt},
          ]}
        />
        <Text style={[styles.initials, {fontSize: size * 0.36}]}>
          {initials(author.name, author.username)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.surface,
  },
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  highlight: {
    position: 'absolute',
    top: '-45%',
    left: '-45%',
    borderRadius: radius.pill,
    opacity: 0.55,
    transform: [{scale: 1.1}],
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
