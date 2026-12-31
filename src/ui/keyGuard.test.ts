import { describe, expect, it } from 'vitest';
import { controlHeld, isShortcut } from './keyGuard';

describe('Atajos del navegador', () => {
  it('solo pregunta al cerrar con Ctrl pulsado', () => {
    expect(controlHeld(new Set(['KeyW']))).toBe(false);
    expect(controlHeld(new Set(['ControlLeft', 'KeyW']))).toBe(true);
  });

  it('jugando agachado no se imprime, ni se guarda, ni se busca; lo demás sigue siendo del navegador', () => {
    const press = (code: string, ctrlKey = true, shiftKey = false) => isShortcut({ code, ctrlKey, shiftKey });
    expect([press('KeyS'), press('KeyP'), press('Digit1')]).toEqual([true, true, true]);
    expect([press('KeyS', false), press('KeyI', true, true), press('F5')]).toEqual([false, false, false]);
  });
});
