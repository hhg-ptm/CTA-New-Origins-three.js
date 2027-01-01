import { describe, expect, it } from 'vitest';
import { ACTIONS, Bindings, keyName } from './bindings';

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

describe('Teclas', () => {
  it('de fábrica no se repite ninguna', () => {
    expect(new Set(ACTIONS.map((a) => a.code)).size).toBe(ACTIONS.length);
    expect(new Bindings().actionOf('ArrowUp')).toBe('forward');
    expect(keyName('KeyF')).toBe('F');
    expect(keyName('Space')).toBe('Espacio');
  });

  it('al repetir una tecla intercambia las dos acciones y lo recuerda', () => {
    const store = memory();
    const keys = new Bindings(store);
    expect(keys.set('use', 'KeyG')).toBe('greet');
    expect(keys.actionOf('KeyG')).toBe('use');
    expect(keys.actionOf('KeyF')).toBe('greet');
    const again = new Bindings(store);
    expect(again.code('use')).toBe('KeyG');
    again.reset();
    expect(new Bindings(store).code('use')).toBe('KeyF');
  });

  it('quien tenía cambiada la tecla de bajar volando la conserva para agacharse', () => {
    const store = memory();
    new Bindings(store).set('crouch', 'KeyN');
    const [key, saved] = [...store.data][0]!;
    const old = memory({ [key]: saved.replace('"crouch"', '"sink"') });
    expect(new Bindings(old).code('crouch')).toBe('KeyN');
  });

  it('agacharse va en Ctrl y también en la C, sin tocar a quien la cambió', () => {
    const keys = new Bindings();
    expect([keys.actionOf('ControlLeft'), keys.actionOf('KeyC')]).toEqual(['crouch', 'crouch']);
    // Guardadas antes del cambio: con la C de fábrica pasa a Ctrl; con otra tecla, o con Ctrl ya ocupado, se queda.
    expect(new Bindings(memory({ 'cta-teclas': '{"use":"KeyE","crouch":"KeyC","yield":"KeyF"}' })).code('crouch')).toBe('ControlLeft');
    expect(new Bindings(memory({ 'cta-teclas': '{"crouch":"KeyZ"}' })).code('crouch')).toBe('KeyZ');
    expect(new Bindings(memory({ 'cta-teclas': '{"run":"ControlLeft","crouch":"KeyC"}' })).code('crouch')).toBe('KeyC');
    // Quien la vuelve a poner en la C, la conserva.
    const store = memory();
    new Bindings(store).set('crouch', 'KeyC');
    expect(new Bindings(store).code('crouch')).toBe('KeyC');
  });

  it('no deja usar Escape y descarta datos estropeados', () => {
    const keys = new Bindings();
    expect(keys.set('use', 'Escape')).toBe(false);
    expect(keys.code('use')).toBe('KeyF');
    expect(new Bindings(memory({ 'cta-teclas': '{roto' })).code('rob')).toBe('KeyX');
    expect(new Bindings(memory({ 'cta-teclas': '{"use":"KeyX"}' })).code('use')).toBe('KeyF');
  });

  it('quien tenía teclas propias de antes del mapa las conserva', () => {
    const keys = new Bindings(memory({ 'cta-teclas': '{"use":"KeyE","sound":"KeyM"}' }));
    expect(keys.code('use')).toBe('KeyE');
    expect(keys.actionOf('KeyM')).toBe('map');
    expect(keys.actionOf('KeyN')).toBe('sound');
  });

  it('el móvil no le quita la tecla a quien ya la usaba', () => {
    const keys = new Bindings(memory({ 'cta-teclas': '{"use":"KeyQ"}' }));
    expect(keys.code('use')).toBe('KeyQ');
    expect(keys.code('phone')).toBe('KeyE');
    // Rendirse, que llegó después, coge otra libre.
    expect(keys.code('yield')).toBe('KeyJ');
  });

  it('una tecla elegida manda sobre las flechas', () => {
    const keys = new Bindings();
    keys.set('use', 'ArrowUp');
    expect(keys.actionOf('ArrowUp')).toBe('use');
    expect(keys.held(new Set(['KeyW']), 'forward')).toBe(true);
    expect(keys.held(new Set(['ArrowUp']), 'forward')).toBe(false);
  });
});
