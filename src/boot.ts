import { askWho } from './save/entry';
import { loading } from './ui/loading';
// Se pone a pintar las texturas ya, mientras llega lo demás.
import './render/paintAhead';

/** Deja que el navegador pinte lo que hay antes de seguir. En una pestaña de fondo no se pinta: se sigue igual. */
const painted = (): Promise<void> => new Promise((resolve) => {
  requestAnimationFrame(() => { setTimeout(resolve, 0); });
  setTimeout(resolve, 300);
});

function hasWebGL(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  // Los navegadores limitan cuántos hay a la vez: este ya no hace falta.
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return gl !== null;
}

async function boot(): Promise<void> {
  loading.show('Descargando el juego…', 0.38, 10);
  // Se pregunta ya, mientras se descarga y se monta la ciudad.
  askWho();
  await painted();
  const slow = setTimeout(() => loading.show('Descargando el juego… La conexión va lenta, un momento.', 0.38, 10), 8000);
  try {
    // Trae el juego y lo pone en marcha: el primer montaje del barrio ocupa al navegador un rato.
    const { started } = await import('./main');
    clearTimeout(slow);
    await started;
  } catch (error) {
    clearTimeout(slow);
    console.error('No se pudo arrancar el juego:', error);
    // Se pregunta solo si algo ha fallado: abrir un dibujo de prueba costaba tres décimas en cada arranque.
    loading.fail(hasWebGL()
      ? 'El juego no ha podido arrancar. Comprueba la conexión y vuelve a intentarlo.'
      : 'Tu navegador no puede dibujar en 3D. Activa la aceleración por hardware en sus ajustes o prueba con otro navegador.');
  }
}

void boot();
