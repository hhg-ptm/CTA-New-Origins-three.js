import { forecast, type Story } from '../game/phone';

export interface Site {
  id: string;
  /** Dirección inventada: ese dominio no existe. */
  url: string;
  name: string;
  about: string;
  color: string;
  /** Palabras por las que sale en el buscador. */
  tags: string;
}

export const SITES: readonly Site[] = [
  { id: 'travel', url: 'vuelabaratoymal.cta', name: 'Vuela Barato y Mal', about: 'Viajes con salida inmediata y letra pequeña.', color: '#1f7f9e', tags: 'viajes viajar vacaciones hotel playa avion tren escapada lisboa paris' },
  { id: 'dates', url: 'arrejuntaos.cta', name: 'Arrejuntaos', about: 'Citas para gente con poca prisa y buena letra.', color: '#c93d5f', tags: 'citas ligar amor pareja solteros conocer gente' },
  { id: 'cheeky', url: 'picardias.cta', name: 'Picardías +18', about: 'Titulares calientes, contenido templado.', color: '#d6357f', tags: 'picaronas picardias adultos sexy atrevido +18 caliente' },
  { id: 'jokes', url: 'laguasa.cta', name: 'La Guasa', about: 'Chistes malos y monólogos peores.', color: '#c2701c', tags: 'comedia chistes humor risa monologos gracia' },
  { id: 'videos', url: 'miraesto.cta', name: 'Mira Esto', about: 'Vídeos que nadie había pedido.', color: '#c8342b', tags: 'videos ver tele retos directo' },
  { id: 'news', url: 'eladarve.cta', name: 'El Adarve Digital', about: 'Lo que pasa en la calle, antes de que se enfríe.', color: '#8f3324', tags: 'noticias periodico sucesos policia diario' },
  { id: 'used', url: 'rastrillo.cta', name: 'El Rastrillo', about: 'Vende tu coche sin moverte del sitio.', color: '#3e7a5c', tags: 'segunda mano vender coche moto usado' },
  { id: 'council', url: 'ayuntamiento.cta', name: 'Trámites del Ayuntamiento', about: 'Licencias, multas y colas, ahora por internet.', color: '#355c8a', tags: 'ayuntamiento licencia armas multa papeles tramites' },
  { id: 'history', url: 'piedravieja.cta', name: 'Piedra Vieja', about: 'Historia de Cáceres contada sin prisa.', color: '#7c6440', tags: 'historia caceres torre bujaco muralla plaza mayor arco estrella norba' },
  { id: 'recipes', url: 'laolla.cta', name: 'La Olla de Tomasa', about: 'Recetas de toda la vida, con medidas a ojo.', color: '#b3622d', tags: 'recetas cocina migas comida torreznos patatas' },
  { id: 'weather', url: 'quetiempohace.cta', name: '¿Qué tiempo hace?', about: 'Asómate a la ventana. O entra aquí.', color: '#3b7f9c', tags: 'tiempo sol calor temperatura lluvia' },
  { id: 'storks', url: 'ciguenas.cta', name: 'Cigüeñas en directo', about: 'Un nido, un tejado y mucha paciencia.', color: '#55606b', tags: 'ciguenas pajaros nido tejado aves' },
  { id: 'stars', url: 'astrosdebarrio.cta', name: 'Astros de Barrio', about: 'Tu futuro, a ojo.', color: '#6a55c4', tags: 'horoscopo signos suerte futuro tarot' },
  { id: 'quiz', url: 'cuantosabes.cta', name: '¿Cuánto sabes de Cáceres?', about: 'Seis preguntas y un veredicto.', color: '#54803a', tags: 'test cuestionario preguntas juego caceres' },
  { id: 'forum', url: 'forodelbarrio.cta', name: 'Foro del Barrio', about: 'Opiniones que nadie ha contrastado.', color: '#4a6282', tags: 'foro opiniones vecinos aparcar debate' },
];

const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Páginas que casan con lo buscado, por dirección, nombre o tema. */
export function findSites(text: string): Site[] {
  const words = plain(text).split(/\s+/).filter((w) => w.length > 1);
  if (words.length === 0) return [];
  return SITES.filter((s) => words.some((w) => plain(`${s.url} ${s.name} ${s.about} ${s.tags}`).includes(w)));
}

const FILLER: readonly Story[] = [
  { title: 'Las cigüeñas adelantan la mudanza', text: 'Los tejados del casco viejo vuelven a tener inquilinos. No pagan alquiler.' },
  { title: 'Un vecino asegura haber aparcado a la primera', text: 'La noticia corre por el barrio, aunque nadie ha podido confirmarla.' },
  { title: 'Sube el precio del pincho de tortilla', text: 'Los parroquianos convocan una reunión urgente en la barra.' },
  { title: 'Se busca al que afina la guitarra en la plaza', text: 'Para felicitarlo, dicen unos. Para que pare, dicen otros.' },
];

/** Texto de cada página, por párrafos: `# ` es un titular. */
export function siteText(id: string, now: { hour: number; news: readonly Story[] }): string[] {
  switch (id) {
    case 'news':
      return [...now.news, ...FILLER].slice(0, 6).flatMap((s) => [`# ${s.title}`, s.text]);
    case 'history':
      return ['# Antes de todo', 'Los romanos fundaron aquí Norba Caesarina hacia el siglo I antes de Cristo. Todavía salen piedras suyas en los cimientos.', '# La muralla', 'Buena parte de lo que ves es almohade, del siglo XII. La torre de Bujaco vigila la Plaza Mayor desde entonces.', '# El Arco de la Estrella', 'Se abrió en el siglo XVIII, y en esviaje, para que los carruajes pudieran girar. Aún se agradece.', '# Patrimonio de la Humanidad', 'Desde 1986. Los adoquines siguen sin perdonar a quien lleva tacones.'];
    case 'recipes':
      return ['# Migas', 'Pan del día anterior, en miguitas, y un poco de agua con sal la noche antes. No te pases con el agua.', 'Ajos con piel y torreznos en aceite. Saca los torreznos, echa pimentón y, antes de que se queme, el pan.', 'Remover, remover y remover. Media hora. No vale sentarse.', '# Patatas revolconas', 'Cuécelas, machácalas y dales color con pimentón. Torreznos por encima, los que quieras. O más.'];
    case 'weather': {
      const list = [0, 3, 6, 9].map((ahead) => ({ at: Math.floor(now.hour + ahead) % 24, ...forecast((now.hour + ahead) % 24) }));
      return [`# ${list[0]!.degrees} grados ahora`, list[0]!.text, ...list.slice(1).flatMap(({ at, degrees, text }) => [`# A las ${at}:00, ${degrees} grados`, text])];
    }
    case 'storks':
      return [now.hour < 7 || now.hour >= 22 ? '# Duermen' : '# Hay una en casa', now.hour < 7 || now.hour >= 22 ? 'De pie y a una pata. Cada cual descansa como quiere.' : 'Está mirando al sur. Lleva así cuarenta minutos.', '# Comentarios', '«Se ha movido.» — paciencia_infinita', '«No, ha sido el viento.» — tejados_y_mas', '«Yo sigo aquí desde el martes.» — paciencia_infinita'];
    default:
      return [];
  }
}
