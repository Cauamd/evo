import * as Haptics from 'expo-haptics';

/** Toque leve: trocar de aba, abrir o (+), soltar um item. Nunca quebra a tela se o aparelho não tiver vibração. */
export function toque() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/** Confirmação de algo concluído (venda feita). */
export function concluido() {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
