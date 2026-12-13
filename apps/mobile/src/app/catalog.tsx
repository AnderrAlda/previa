// The design-system catalogue: every primitive in src/ui in its states. Only reachable in development
// builds (or an export with EXPO_PUBLIC_CATALOG=1, for screenshots); see `showCatalog` in _layout.
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { color, space } from '../theme';
import {
  Avatar,
  AvatarStack,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  Heat,
  Icon,
  iconNames,
  ListRow,
  LocalStamp,
  PhotoCard,
  Screen,
  screenPadding,
  SectionHeader,
  Segmented,
  Sheet,
  Skeleton,
  StatTile,
  Text,
  TextField,
  Toast,
  Toggle,
} from '../ui';

const photo = require('../../assets/catalog-photo.jpg');
const people = [
  { id: 'a1', name: 'Lucía Vela' },
  { id: 'b2', name: 'Iker Ruiz' },
  { id: 'c3', name: 'zoe' },
  { id: 'd4', name: 'Marta Gil' },
  { id: 'e5', name: 'Nora Sanz' },
  { id: 'f6', name: 'Unai Etxe' },
];
const noop = () => {};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <SectionHeader title={title} />
      {children}
    </View>
  );
}

export default function Catalog() {
  const [tab, setTab] = useState<'noches' | 'listas' | 'sitios'>('noches');
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [chip, setChip] = useState(true);
  const [toggle, setToggle] = useState(true);
  const hideToast = useCallback(() => setToast(null), []);

  return (
    <Screen bleed>
      <ScrollView contentContainerStyle={[screenPadding, styles.content]}>
        <Text variant="title">catálogo</Text>

        <Section title="tipografía">
          <Text variant="display">42</Text>
          <Text variant="title">título de pantalla</Text>
          <Text variant="headline">titular de sección</Text>
          <Text>cuerpo de texto</Text>
          <Text variant="small" tone="muted">
            texto pequeño apagado
          </Text>
          <Text variant="label">etiqueta</Text>
          <Text variant="stamp" tone="accent">
            '26 12 13 02:14
          </Text>
        </Section>

        <Section title="colores">
          <View style={styles.wrap}>
            {(['bg', 'surface', 'raised', 'faint', 'muted', 'text', 'accent'] as const).map((c) => (
              <View key={c} style={styles.swatchBox}>
                <View style={[styles.swatch, { backgroundColor: color[c] }]} />
                <Text variant="label" tone="muted">
                  {c}
                </Text>
              </View>
            ))}
          </View>
        </Section>

        <Section title="iconos">
          <View style={styles.wrap}>
            {iconNames.map((n) => (
              <View key={n} style={styles.iconBox}>
                <Icon name={n} label={n} />
              </View>
            ))}
          </View>
        </Section>

        <Section title="avatares">
          <View style={styles.rowWrap}>
            <Avatar {...people[0]!} size="sm" />
            <Avatar {...people[1]!} />
            <Avatar {...people[2]!} size="lg" out />
            <AvatarStack people={people} />
          </View>
        </Section>

        <Section title="botones">
          <Button label="hacer check-in" onPress={noop} />
          <Button label="ahora no" variant="ghost" onPress={noop} />
          <Button label="desactivado" onPress={noop} disabled />
        </Section>

        <Section title="insignias">
          <View style={styles.rowWrap}>
            <Badge label="nuevo" />
            <Badge label="secreto" icon="secret" tone="solid" />
            <Badge label="en directo" tone="accent" />
            <LocalStamp label="local de madrid" />
          </View>
        </Section>

        <Section title="tarjetas">
          <Card>
            <Text variant="headline">nave hertz</Text>
            <Text variant="small" tone="muted">
              club · lavapiés
            </Text>
          </Card>
          <Card onPress={noop} label="abrir noche">
            <Text>tarjeta pulsable</Text>
          </Card>
          <View style={styles.row}>
            <View style={styles.flex}>
              <PhotoCard source={photo} stamp="'26 12 13 02:14" label="foto de la noche" onPress={noop} />
            </View>
            <View style={styles.flex}>
              <PhotoCard source={null} label="foto cargando" />
            </View>
          </View>
        </Section>

        <Section title="números">
          <View style={styles.row}>
            <StatTile value={42} label="noches" />
            <StatTile value={17} label="sitios" accent />
            <StatTile value="3h" label="media" />
          </View>
        </Section>

        <View style={styles.section}>
          <SectionHeader title="filas" onSeeAll={noop} />
          <ListRow title="Lucía Vela" subtitle="@lucia.vela · madrid" leading={<Avatar {...people[0]!} />} onPress={noop} />
          <ListRow
            title="Iker Ruiz"
            subtitle="12 noches"
            leading={<Avatar {...people[1]!} />}
            action={<Button label="seguir" variant="ghost" onPress={noop} />}
          />
          <ListRow title="sin acción" subtitle="solo lectura" leading={<Icon name="place" tone="muted" />} />
        </View>

        <Section title="pestañas">
          <Segmented
            label="ver"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'noches', label: 'noches' },
              { value: 'listas', label: 'listas' },
              { value: 'sitios', label: 'sitios' },
            ]}
          />
        </Section>

        <Section title="controles">
          <View style={styles.rowWrap}>
            <Chip label="techno" chosen={chip} multi onPress={() => setChip(!chip)} />
            <Chip label="terraza" chosen={false} multi onPress={noop} />
          </View>
          <Toggle label="noche secreta" on={toggle} onChange={setToggle} />
          <TextField accessibilityLabel="nombre" placeholder="cómo te llaman" />
          <Heat people={12} />
        </Section>

        <Section title="cargando">
          <View style={styles.row}>
            <Skeleton width={40} height={40} round />
            <View style={[styles.flex, styles.gap]}>
              <Skeleton height={16} width="60%" />
              <Skeleton height={12} width="40%" />
            </View>
          </View>
          <Skeleton height={160} />
        </Section>

        <Section title="vacío">
          <EmptyState
            icon="people"
            title="todavía no sigues a nadie"
            body="sigue a gente de tu ciudad y verás sus noches aquí."
            action={{ label: 'buscar gente', onPress: noop }}
          />
        </Section>

        <Section title="hojas y avisos">
          <Button label="abrir hoja" variant="ghost" onPress={() => setSheet(true)} />
          <Button label="mostrar aviso" variant="ghost" onPress={() => setToast('guardado en tu lista')} />
        </Section>
      </ScrollView>

      <Sheet visible={sheet} onClose={() => setSheet(false)} title="añadir a una lista">
        <ListRow title="para el finde" subtitle="4 sitios" onPress={() => setSheet(false)} />
        <ListRow title="terrazas" subtitle="7 sitios" onPress={() => setSheet(false)} />
        <Button label="cerrar" variant="ghost" onPress={() => setSheet(false)} />
      </Sheet>
      <Toast message={toast} onHide={hideToast} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.xl, paddingBottom: space.xxl },
  section: { gap: space.md },
  row: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  flex: { flex: 1 },
  gap: { gap: space.xs },
  swatchBox: { alignItems: 'center', gap: space.xs },
  swatch: { width: 48, height: 48, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: color.faint },
  iconBox: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
