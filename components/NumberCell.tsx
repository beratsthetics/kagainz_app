// Set satırındaki kilo / tekrar kutusu. Yazarken metne dokunulmaz ("82," silinip "82" olmaz),
// kutudan çıkınca dile uygun biçimde gösterilir (82,5).
import { useEffect, useRef, useState } from 'react';
import { Platform, TextInput } from 'react-native';

import { MAX_FONT_SCALE } from '@/components/T';
import { fonts, radius } from '@/constants/theme';
import { translate } from '@/lib/i18n';
import { num } from '@/lib/setFormat';
import { useColors } from '@/lib/theme';

export function NumberCell({
  value,
  placeholder,
  onChange,
  width,
  decimal,
  label,
}: {
  value: number | null;
  placeholder: string;
  onChange: (v: number | null) => void;
  width: number;
  decimal?: boolean;
  label?: string;
}) {
  const colors = useColors();
  const show = (v: number | null) => (v == null ? '' : v >= 1000 ? String(v) : num(v));
  const [text, setText] = useState(show(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(show(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <TextInput
      value={text}
      accessibilityLabel={label && translate(label)}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      placeholder={placeholder}
      placeholderTextColor={colors.textDim}
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      selectTextOnFocus
      onFocus={() => (focused.current = true)}
      onBlur={() => {
        focused.current = false;
        setText(show(value));
      }}
      onChangeText={(t) => {
        const clean = decimal ? t.replace(/[^\d.,]/g, '') : t.replace(/\D/g, '');
        setText(clean);
        const n = parseFloat(clean.replace(',', '.'));
        onChange(Number.isFinite(n) ? n : null);
      }}
      style={{
        width,
        height: 40,
        borderRadius: radius.sm,
        backgroundColor: colors.surfaceAlt,
        borderWidth: 1,
        borderColor: colors.border,
        textAlign: 'center',
        fontFamily: fonts.bodyBold,
        fontSize: 15,
        color: colors.text,
        ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : null),
      }}
    />
  );
}
