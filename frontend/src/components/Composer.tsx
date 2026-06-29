import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type KeyboardEvent,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {api} from '../api/client';
import {colors, radius, shadow, spacing, type} from '../theme';
import {popSpring} from '../utils/animations';

const MAX = 5000;

/**
 * Floating "compose" button + a slide-up sheet for writing a new post. Keeps
 * the Feed screen the home base while letting the user actually add content —
 * the post is auto-embedded & authenticity-scored by the backend on create.
 */
export function Composer({onPosted}: {onPosted: () => void}) {
  const [open, setOpen] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;

  const pressIn = () =>
    Animated.spring(scale, {toValue: 0.9, ...popSpring}).start();
  const pressOut = () =>
    Animated.spring(scale, {toValue: 1, ...popSpring}).start();

  return (
    <>
      <Animated.View style={[styles.fabWrap, {transform: [{scale}]}]}>
        <Pressable
          onPress={() => setOpen(true)}
          onPressIn={pressIn}
          onPressOut={pressOut}
          accessibilityRole="button"
          accessibilityLabel="Write a new post"
          style={styles.fab}>
          <Text style={styles.fabIcon}>＋</Text>
        </Pressable>
      </Animated.View>

      <ComposeSheet
        visible={open}
        onClose={() => setOpen(false)}
        onPosted={() => {
          setOpen(false);
          onPosted();
        }}
      />
    </>
  );
}

function ComposeSheet({
  visible,
  onClose,
  onPosted,
}: {
  visible: boolean;
  onClose: () => void;
  onPosted: () => void;
}) {
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [hasFilter, setHasFilter] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keyboard-aware lift. RN's <KeyboardAvoidingView> is unreliable inside a
  // Modal (especially Android), so we drive the offset manually from the
  // keyboard frame — works consistently on both platforms.
  const lift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) {
      return;
    }
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = (e: KeyboardEvent) => {
      Animated.timing(lift, {
        toValue: e.endCoordinates?.height ?? 0,
        duration: e.duration || 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    };
    const onHide = (e: KeyboardEvent) => {
      Animated.timing(lift, {
        toValue: 0,
        duration: e?.duration || 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    };
    const showSub = Keyboard.addListener(showEvt, onShow);
    const hideSub = Keyboard.addListener(hideEvt, onHide);
    return () => {
      showSub.remove();
      hideSub.remove();
      lift.setValue(0);
    };
  }, [visible, lift]);

  const reset = () => {
    setBody('');
    setImageUrl('');
    setHasFilter(false);
    setError(null);
    setPosting(false);
  };

  const close = () => {
    if (posting) {
      return;
    }
    reset();
    onClose();
  };

  const canPost = body.trim().length > 0 && !posting;

  const submit = async () => {
    if (!canPost) {
      return;
    }
    setPosting(true);
    setError(null);
    try {
      await api.createPost(body.trim(), imageUrl.trim() || null, hasFilter);
      reset();
      onPosted();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not post. Try again.');
      setPosting(false);
    }
  };

  const remaining = MAX - body.length;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={close}>
      <View style={styles.backdrop}>
        {/* Tap outside the sheet to dismiss. */}
        <Pressable style={styles.backdropTouch} onPress={close} />

        <Animated.View
          style={[styles.sheet, {transform: [{translateY: Animated.multiply(lift, -1)}]}]}>
          <SafeAreaView edges={['bottom']}>
            <View style={styles.grabber} />

            <View style={styles.sheetHeader}>
              <Pressable onPress={close} hitSlop={10} disabled={posting}>
                <Text style={[styles.cancel, posting && styles.disabledText]}>
                  Cancel
                </Text>
              </Pressable>
              <Text style={styles.sheetTitle}>New post</Text>
              <Pressable
                onPress={submit}
                hitSlop={10}
                disabled={!canPost}
                style={({pressed}) => [
                  styles.postBtn,
                  !canPost && styles.postBtnDisabled,
                  pressed && canPost && styles.postBtnPressed,
                ]}>
                {posting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.postBtnText}>Post</Text>
                )}
              </Pressable>
            </View>

            <View style={styles.sheetInner}>
              <TextInput
                style={styles.input}
                value={body}
                onChangeText={setBody}
                placeholder="What's real right now? No highlight reels."
                placeholderTextColor={colors.faint}
                multiline
                autoFocus
                maxLength={MAX}
                editable={!posting}
                textAlignVertical="top"
              />

              <TextInput
                style={styles.imageInput}
                value={imageUrl}
                onChangeText={setImageUrl}
                placeholder="Optional image URL (https://…)"
                placeholderTextColor={colors.faint}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                editable={!posting}
              />

              {imageUrl.trim().length > 0 ? (
                <View style={styles.filterRow}>
                  <View style={styles.filterText}>
                    <Text style={styles.filterLabel}>This photo is filtered / edited</Text>
                    <Text style={styles.filterHint}>
                      Honest, unpolished posts rank higher here.
                    </Text>
                  </View>
                  <Switch
                    value={hasFilter}
                    onValueChange={setHasFilter}
                    disabled={posting}
                    trackColor={{false: colors.border, true: colors.accent}}
                    thumbColor="#FFFFFF"
                  />
                </View>
              ) : null}

              <View style={styles.footerRow}>
                {error ? (
                  <Text style={styles.error}>{error}</Text>
                ) : (
                  <Text style={styles.hint}>Posts are ranked on authenticity, not likes.</Text>
                )}
                <Text
                  style={[styles.counter, remaining < 100 && styles.counterWarn]}>
                  {remaining}
                </Text>
              </View>
            </View>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fabWrap: {
    position: 'absolute',
    right: spacing(5),
    bottom: spacing(7),
    ...shadow.accent,
    borderRadius: radius.pill,
  },
  fab: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabIcon: {color: '#FFFFFF', fontSize: 30, fontWeight: '400', marginTop: -2},

  backdrop: {flex: 1, backgroundColor: 'rgba(28,26,23,0.45)', justifyContent: 'flex-end'},
  backdropTouch: {position: 'absolute', top: 0, left: 0, right: 0, bottom: 0},
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '90%',
  },
  sheetInner: {paddingHorizontal: spacing(4), paddingBottom: spacing(4)},
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
    marginTop: spacing(2.5),
    marginBottom: spacing(2),
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing(3),
    paddingHorizontal: spacing(4),
  },
  sheetTitle: {...type.title, color: colors.ink},
  cancel: {...type.meta, color: colors.muted},
  disabledText: {opacity: 0.4},
  postBtn: {
    backgroundColor: colors.accent,
    paddingHorizontal: spacing(5),
    paddingVertical: spacing(2),
    borderRadius: radius.pill,
    minWidth: 72,
    alignItems: 'center',
    ...shadow.accent,
  },
  postBtnDisabled: {backgroundColor: colors.faint, ...Platform.select({ios: {shadowOpacity: 0}, android: {elevation: 0}})},
  postBtnPressed: {opacity: 0.85},
  postBtnText: {...type.meta, color: '#FFFFFF', fontWeight: '700'},

  input: {
    ...type.body,
    color: colors.ink,
    minHeight: 130,
    maxHeight: 240,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing(3.5),
  },
  imageInput: {
    ...type.meta,
    color: colors.ink,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing(3.5),
    paddingVertical: spacing(3),
    marginTop: spacing(3),
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing(3),
    paddingHorizontal: spacing(1),
  },
  filterText: {flex: 1, paddingRight: spacing(3)},
  filterLabel: {...type.meta, color: colors.inkSoft},
  filterHint: {...type.tiny, color: colors.muted, marginTop: 2},
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing(3),
  },
  hint: {...type.tiny, color: colors.muted, flex: 1},
  error: {...type.meta, color: colors.danger, flex: 1},
  counter: {...type.tiny, color: colors.faint, marginLeft: spacing(2)},
  counterWarn: {color: colors.accent},
});
