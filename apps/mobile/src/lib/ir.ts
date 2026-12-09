import type { Href } from 'expo-router';

/** Rotas novas ainda não estão nos tipos gerados (o Expo regenera ao abrir o app); este helper evita quebrar o typecheck. */
export const rota = (caminho: string): Href => caminho as unknown as Href;
