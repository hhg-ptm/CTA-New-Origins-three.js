"""Coches del juego. Diseño propio, sin marca: los modelos y sus medidas están en `SPECS`.

  blender -b -P tools/create_car.py -- <modelo> [vista_previa.png]

Se modela en ejes de Three.js (Y arriba, morro hacia +Z) y se convierte al
escribir la malla. Genera public/models/<modelo>.glb. Todos comparten batalla,
nombres de nodos y materiales y puesto de conducción, así que el juego los trata
igual; `SPECS` recoge en qué se distinguen.
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from modelado import MAT, bl, dust, finish, lerp, make, material, rbox, save, tube  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
KIND = ARGS[0] if ARGS else 'compact-car'
OUT = ROOT / 'public' / 'models' / f'{KIND}.glb'
PREVIEW = ARGS[1] if len(ARGS) > 1 else None

BASE = {
    'rear': -1.99,          # final de la carrocería
    'nose': 1.99,           # y principio
    'doors': 4,
    'face': 'plain',        # plain, sedan, slim, round
    'tail': 0.235,          # altura de los pilotos
    'bed': False,           # caja descubierta detrás de la cabina
    'rails': False,         # barras en el techo
    'clad': False,          # pasos de rueda en plástico negro
    'sport': False,         # faldones, difusor y dos escapes
    'roof': 1.425,
    'lift': 0.0,            # altura extra sobre las ruedas
    'radius': 0.31,
    'wheel_x': 0.735,
    'tyre': 1.0,            # anchura relativa del neumático
    'half': (0.775, 0.60),  # media anchura de la cabina abajo y arriba
    'front': (0.98, 0.30),  # base y remate del parabrisas
    'back': (-1.86, -1.50),
    'pillar': (0.62, 0.42),
    'cargo': False,         # sin lunas ni asientos detrás
    'bench': 0.0,
    'bumper': 'Trim',
    'spokes': 6,
    'rim': 1.0,             # llanta más grande y neumático más bajo
    'width': None,          # planta, si no es la de siempre
    'top': None,
    'beacons': False,       # puente de luces y mampara
    'rough': False,
    'wheel_z': 1.25,        # semibatalla
    'contrast': False,      # techo de otro color
    'lamp': None,           # faro redondo: x, altura, diámetro y retranqueo
    'back_y': 0.0,          # lo que bajan pilotos, matrícula y tirador
    'wing': False,          # alerón alto y tomas de aire en los costados
    'step': 0.0,            # lo que sube el techo detrás de la cabina
    'glass': 0.0,           # en las furgonetas, parte del alto de la cabina a la que acaban las lunas
    'brow': 0.0,            # lo que se echa atrás la frente por encima del parabrisas
    'style': '',            # frontal de los de cara 'hatch': ancho, llano u ovalo; si no, el de cada casa
    'boot': False,          # maletero aparte: sin alerón en el techo
    'belt': 0.905,          # cintura: donde acaba la chapa y empieza la cabina
    'door_glass': None,     # luna de la puerta, de alféizar a techo, en alturas relativas de la cabina
    'quarter': 0.22,        # del parabrisas al principio de la luna de la puerta, abajo
    'make': 'almena',       # casa, todas inventadas: almena, hinode, dehesa o ciguena; decide el escudo
}
# Planta de un coche actual: esquinas llenas en vez de afiladas.
# La de un furgón: detrás, llena; el morro, en arco.
VAN = [(-1.99, 0.69), (-1.93, 0.765), (-1.78, 0.81), (-1.3, 0.845), (0, 0.85), (1.15, 0.845), (1.5, 0.82), (1.75, 0.765), (1.91, 0.685), (1.99, 0.60)]
BLUNT = [(-1.99, 0.70), (-1.93, 0.77), (-1.78, 0.815), (-1.3, 0.845), (0, 0.85), (1.25, 0.845), (1.65, 0.815), (1.88, 0.755), (1.99, 0.665)]
SPECS = {
    # Los dos de la casa Almena (marca inventada): compactos actuales de cinco puertas, bajos y con el costado hundido.
    'compact-car': {'rear': -1.97, 'nose': 2.04, 'roof': 1.45, 'radius': 0.325, 'rim': 1.17, 'wheel_x': 0.752, 'tyre': 1.0, 'half': (0.785, 0.60), 'front': (0.98, 0.16), 'back': (-1.88, -1.54), 'pillar': (0.50, 0.56),
                    'bench': 0.14, 'bumper': None, 'spokes': 5, 'face': 'hatch', 'width': BLUNT,
                    'top': [(-1.99, 0.87), (-1.94, 0.935), (-1.82, 0.955), (-1.4, 0.94), (0.6, 0.905), (0.98, 0.91), (1.45, 0.88), (1.78, 0.825), (1.93, 0.77), (1.99, 0.71)]},
    'hatch': {'rear': -2.16, 'nose': 2.18, 'wheel_z': 1.33, 'roof': 1.435, 'lift': 0.0, 'radius': 0.335, 'rim': 1.18, 'wheel_x': 0.752, 'tyre': 1.05, 'half': (0.785, 0.585), 'front': (0.98, 0.08), 'back': (-2.06, -1.54), 'pillar': (0.56, 0.60),
              'bench': 0.10, 'bumper': None, 'spokes': 5, 'face': 'hatch', 'width': BLUNT,
              'top': [(-1.99, 0.86), (-1.94, 0.935), (-1.82, 0.96), (-1.4, 0.945), (0.6, 0.905), (0.98, 0.905), (1.45, 0.87), (1.78, 0.805), (1.93, 0.75), (1.99, 0.70)]},
    'sedan': {'rear': -2.24, 'nose': 2.16, 'wheel_z': 1.30, 'roof': 1.425, 'radius': 0.325, 'rim': 1.15, 'wheel_x': 0.752, 'half': (0.785, 0.58), 'front': (0.98, 0.10), 'back': (-1.76, -1.08), 'pillar': (0.52, 0.42),
              'bench': 0.14, 'bumper': None, 'spokes': 5, 'face': 'hatch', 'style': 'ancho', 'boot': True, 'width': BLUNT,
              'top': [(-1.99, 0.90), (-1.94, 0.975), (-1.82, 0.995), (-1.4, 0.965), (-0.9, 0.93), (0.6, 0.905), (0.98, 0.905), (1.45, 0.87), (1.78, 0.805), (1.93, 0.75), (1.99, 0.70)]},
    # Furgonetas actuales: capó corto que sigue la línea del parabrisas, cintura alta, lunas pequeñas y costado de una pieza.
    'van': {'rear': -2.12, 'nose': 2.02, 'wheel_z': 1.32, 'roof': 1.80, 'belt': 1.00, 'radius': 0.315, 'wheel_x': 0.745, 'half': (0.835, 0.72), 'front': (1.34, 0.42), 'back': (-2.105, -2.04), 'pillar': (0.34, 0.32),
            'cargo': True, 'spokes': 0, 'face': 'van', 'bumper': None, 'width': VAN, 'glass': 0.76, 'door_glass': (0.10, 0.66), 'brow': 0.14, 'quarter': 0.46,
            'top': [(-1.99, 0.985), (-1.94, 0.998), (-1.82, 1.0), (-1.4, 1.0), (0.6, 1.0), (0.98, 1.0), (1.36, 0.995), (1.62, 0.955), (1.80, 0.895), (1.92, 0.815), (1.99, 0.72)]},
    # Los humildes de la casa Almena, actuales y sencillos. El Hurdes: urbano corto y alto, de cinco puertas.
    'hurdes': {'rear': -1.72, 'nose': 1.80, 'wheel_z': 1.14, 'roof': 1.53, 'radius': 0.295, 'rim': 1.05, 'wheel_x': 0.735, 'tyre': 0.88, 'half': (0.785, 0.65), 'front': (1.02, 0.46), 'back': (-1.64, -1.46), 'pillar': (0.30, 0.32),
               'bench': 0.22, 'bumper': None, 'spokes': 0, 'face': 'hatch', 'style': 'llano', 'width': BLUNT,
               'top': [(-1.99, 0.89), (-1.94, 0.945), (-1.82, 0.955), (-1.4, 0.94), (0.6, 0.905), (0.98, 0.92), (1.45, 0.915), (1.78, 0.875), (1.93, 0.82), (1.99, 0.75)]},
    # El Coria: utilitario de cinco puertas.
    'coria': {'rear': -1.88, 'nose': 1.96, 'wheel_z': 1.24, 'roof': 1.46, 'radius': 0.31, 'rim': 1.12, 'wheel_x': 0.745, 'tyre': 0.95, 'half': (0.785, 0.615), 'front': (0.98, 0.24), 'back': (-1.80, -1.44), 'pillar': (0.46, 0.46),
              'bench': 0.16, 'bumper': None, 'spokes': 8, 'face': 'hatch', 'style': 'llano', 'width': BLUNT,
              'top': [(-1.99, 0.87), (-1.94, 0.935), (-1.82, 0.955), (-1.4, 0.94), (0.6, 0.905), (0.98, 0.91), (1.45, 0.885), (1.78, 0.835), (1.93, 0.78), (1.99, 0.72)]},
    # El Plasencia: la berlina barata, de maletero alto.
    'plasencia': {'rear': -2.20, 'nose': 2.08, 'wheel_z': 1.28, 'roof': 1.45, 'radius': 0.32, 'rim': 1.12, 'wheel_x': 0.748, 'tyre': 0.98, 'half': (0.785, 0.60), 'front': (0.98, 0.18), 'back': (-1.70, -1.18), 'pillar': (0.46, 0.38),
                  'bench': 0.14, 'bumper': None, 'spokes': 10, 'face': 'hatch', 'style': 'llano', 'boot': True, 'width': BLUNT,
                  'top': [(-1.99, 0.90), (-1.94, 0.975), (-1.82, 0.995), (-1.4, 0.965), (-0.9, 0.93), (0.6, 0.905), (0.98, 0.91), (1.45, 0.88), (1.78, 0.825), (1.93, 0.77), (1.99, 0.71)]},
    # Furgonetas de la casa: la Arroyo, de reparto, con la caja más alta que la cabina; la Tajo, grande.
    'arroyo': {'rear': -2.30, 'nose': 2.06, 'wheel_z': 1.36, 'roof': 1.84, 'belt': 1.01, 'radius': 0.315, 'wheel_x': 0.745, 'half': (0.835, 0.73), 'front': (1.36, 0.46), 'back': (-2.285, -2.22), 'pillar': (0.34, 0.32),
               'cargo': True, 'spokes': 0, 'face': 'van', 'bumper': None, 'width': VAN, 'glass': 0.74, 'door_glass': (0.10, 0.64), 'brow': 0.16, 'quarter': 0.46,
               'top': [(-1.99, 0.995), (-1.94, 1.008), (-1.82, 1.01), (-1.4, 1.01), (0.6, 1.01), (0.98, 1.01), (1.36, 1.0), (1.62, 0.955), (1.80, 0.89), (1.92, 0.81), (1.99, 0.71)]},
    'tajo': {'rear': -2.86, 'nose': 2.24, 'wheel_z': 1.62, 'roof': 2.20, 'lift': 0.05, 'belt': 1.07, 'radius': 0.345, 'wheel_x': 0.755, 'tyre': 1.05, 'front': (1.52, 0.50), 'back': (-2.845, -2.78), 'pillar': (0.34, 0.32), 'half': (0.835, 0.755),
             'cargo': True, 'spokes': 0, 'face': 'van', 'bumper': None, 'width': VAN, 'glass': 0.60, 'door_glass': (0.07, 0.50), 'brow': 0.26, 'quarter': 0.60,
             'top': [(-1.99, 1.055), (-1.94, 1.068), (-1.82, 1.07), (-1.4, 1.07), (0.6, 1.07), (0.98, 1.07), (1.42, 1.065), (1.64, 1.02), (1.80, 0.95), (1.92, 0.86), (1.99, 0.75)]},
    'offroad': {'rear': -1.99, 'roof': 1.52, 'lift': 0.12, 'radius': 0.37, 'wheel_x': 0.755, 'tyre': 1.15, 'half': (0.79, 0.69), 'front': (0.98, 0.58),
                'back': (-1.93, -1.87), 'pillar': (0.36, 0.32), 'spokes': 5, 'rough': True,
                'top': [(-1.99, 0.82), (-1.94, 0.885), (-1.82, 0.915), (-1.4, 0.92), (0.6, 0.91), (0.98, 0.915), (1.45, 0.90), (1.78, 0.875), (1.93, 0.83), (1.99, 0.76)]},
    # Ambulancia: la Tajo de techo alto, con puente de luces, equipo de aire y lunas esmeriladas detrás.
    'ambulancia': {'rear': -2.86, 'nose': 2.24, 'wheel_z': 1.62, 'roof': 2.30, 'lift': 0.05, 'belt': 1.07, 'radius': 0.345, 'wheel_x': 0.755, 'tyre': 1.05, 'front': (1.52, 0.50), 'back': (-2.845, -2.78), 'pillar': (0.34, 0.32), 'half': (0.835, 0.755),
             'cargo': True, 'beacons': True, 'spokes': 0, 'face': 'van', 'bumper': None, 'width': VAN, 'glass': 0.55, 'door_glass': (0.05, 0.44), 'brow': -0.10, 'quarter': 0.86,
             'top': [(-1.99, 1.055), (-1.94, 1.068), (-1.82, 1.07), (-1.4, 1.07), (0.6, 1.07), (0.98, 1.07), (1.42, 1.065), (1.64, 1.02), (1.80, 0.95), (1.92, 0.86), (1.99, 0.75)]},
    # --- Policía. La rotulación la pone el juego (src/render/livery.ts).
    # Todocamino actual: morro alto y romo, cintura alta y luna trasera tendida.
    'patrol': {'rear': -2.10, 'nose': 2.06, 'roof': 1.53, 'lift': 0.07, 'radius': 0.36, 'rim': 1.15, 'wheel_x': 0.765, 'tyre': 1.12, 'half': (0.79, 0.635), 'front': (0.98, 0.24), 'back': (-2.02, -1.52),
               'pillar': (0.50, 0.46), 'spokes': 5, 'face': 'modern', 'clad': True, 'beacons': True, 'bumper': None, 'bench': 0.02, 'width': BLUNT,
               'top': [(-1.99, 0.86), (-1.94, 0.93), (-1.82, 0.96), (-1.4, 0.945), (0.6, 0.915), (0.98, 0.93), (1.45, 0.915), (1.78, 0.885), (1.93, 0.84), (1.99, 0.76)]},
    # Compacto rápido de la Nacional: bajo, ancho y con el morro afilado.
    'zeta': {'rear': -2.08, 'nose': 2.10, 'roof': 1.44, 'lift': 0.02, 'radius': 0.335, 'rim': 1.17, 'wheel_x': 0.765, 'tyre': 1.18, 'front': (0.98, 0.14), 'back': (-1.98, -1.36), 'pillar': (0.62, 0.46), 'half': (0.79, 0.60), 'bench': 0.10,
             'bumper': None, 'spokes': 5, 'face': 'modern', 'beacons': True, 'width': BLUNT,
             'top': [(-1.99, 0.87), (-1.94, 0.94), (-1.82, 0.965), (-1.4, 0.945), (0.6, 0.905), (0.98, 0.905), (1.45, 0.87), (1.78, 0.81), (1.93, 0.75), (1.99, 0.68)]},
    # Furgón de la Nacional: largo, alto y con lunas a los lados.
    'furgon': {'rear': -2.62, 'nose': 2.24, 'wheel_z': 1.52, 'roof': 1.98, 'lift': 0.05, 'belt': 1.05, 'radius': 0.35, 'rim': 1.08, 'wheel_x': 0.765, 'tyre': 1.1, 'front': (1.52, 0.52), 'back': (-2.605, -2.53), 'pillar': (1.34, 1.27), 'half': (0.835, 0.74),
               'cargo': True, 'bumper': None, 'spokes': 10, 'face': 'van', 'beacons': True, 'width': VAN, 'glass': 0.66, 'door_glass': (0.08, 0.57), 'brow': 0.22, 'quarter': 0.60,
               'top': [(-1.99, 1.035), (-1.94, 1.048), (-1.82, 1.05), (-1.4, 1.05), (0.6, 1.05), (0.98, 1.05), (1.42, 1.045), (1.64, 1.0), (1.80, 0.935), (1.92, 0.85), (1.99, 0.745)]},
    # Familiar: la berlina con el techo hasta el final.
    'estate': {'rear': -2.26, 'nose': 2.16, 'wheel_z': 1.33, 'roof': 1.445, 'radius': 0.33, 'rim': 1.15, 'wheel_x': 0.752, 'half': (0.785, 0.595), 'front': (0.98, 0.10), 'back': (-2.18, -1.84), 'pillar': (0.44, 0.50), 'bench': 0.10,
               'bumper': None, 'spokes': 10, 'face': 'hatch', 'style': 'ancho', 'rails': True, 'width': BLUNT,
               'top': [(-1.99, 0.87), (-1.94, 0.94), (-1.82, 0.96), (-1.4, 0.945), (0.6, 0.905), (0.98, 0.905), (1.45, 0.87), (1.78, 0.805), (1.93, 0.75), (1.99, 0.70)]},
    # Cupé: bajo, morro largo y luna trasera tendida.
    'coupe': {'rear': -2.06, 'nose': 2.10, 'roof': 1.36, 'lift': -0.07, 'radius': 0.33, 'wheel_x': 0.755, 'tyre': 1.2, 'half': (0.775, 0.555), 'front': (0.98, 0.06),
              'back': (-1.80, -0.98), 'pillar': (0.92, 0.42), 'bench': 0.18, 'bumper': 'Paint', 'spokes': 10, 'doors': 2, 'face': 'slim', 'tail': 0.11, 'sport': True,
              'top': [(-1.99, 0.86), (-1.94, 0.95), (-1.86, 0.985), (-1.5, 0.955), (-0.6, 0.915), (0.6, 0.905), (0.98, 0.89), (1.45, 0.80), (1.78, 0.71), (1.93, 0.65), (1.99, 0.60)]},
    'pickup': {'rear': -2.46, 'nose': 2.16, 'wheel_z': 1.38, 'roof': 1.52, 'lift': 0.12, 'radius': 0.375, 'rim': 1.06, 'wheel_x': 0.76, 'tyre': 1.15, 'half': (0.79, 0.635), 'front': (0.98, 0.32),
               'back': (-0.90, -0.80), 'pillar': (0.22, 0.20), 'spokes': 6, 'doors': 2, 'face': 'modern', 'bumper': None, 'bed': True, 'clad': True, 'width': BLUNT,
               'top': [(-1.99, 0.93), (-1.95, 0.985), (-1.85, 1.0), (-1.1, 1.0), (-0.85, 0.925), (0.6, 0.905), (0.98, 0.93), (1.45, 0.93), (1.78, 0.90), (1.93, 0.85), (1.99, 0.77)]},
    'suv': {'rear': -2.10, 'nose': 2.08, 'wheel_z': 1.28, 'roof': 1.545, 'lift': 0.09, 'radius': 0.355, 'rim': 1.14, 'wheel_x': 0.76, 'tyre': 1.1, 'half': (0.79, 0.62), 'front': (0.98, 0.20), 'back': (-2.02, -1.56),
            'pillar': (0.48, 0.52), 'spokes': 10, 'face': 'modern', 'bumper': None, 'rails': True, 'clad': True, 'width': BLUNT,
            'top': [(-1.99, 0.88), (-1.94, 0.95), (-1.82, 0.975), (-1.4, 0.955), (0.6, 0.915), (0.98, 0.925), (1.45, 0.905), (1.78, 0.87), (1.93, 0.825), (1.99, 0.75)]},
    # Urbano de dos puertas, corto y alto.
    'micro': {'rear': -1.74, 'nose': 1.86, 'wheel_z': 1.18, 'roof': 1.50, 'radius': 0.30, 'rim': 1.10, 'wheel_x': 0.738, 'half': (0.785, 0.615), 'front': (1.02, 0.36), 'back': (-1.66, -1.36), 'pillar': (0.50, 0.44),
              'bench': 0.12, 'bumper': None, 'spokes': 8, 'doors': 2, 'face': 'hatch', 'style': 'ovalo', 'width': BLUNT, 'contrast': True,
              'top': [(-1.99, 0.84), (-1.94, 0.92), (-1.82, 0.955), (-1.4, 0.945), (0.6, 0.905), (0.98, 0.915), (1.40, 0.89), (1.70, 0.83), (1.90, 0.75), (1.99, 0.665)]},
    # Utilitario de los setenta: cromados, faros redondos y formas rectas.
    'classic': {'rear': -2.02, 'nose': 1.93, 'roof': 1.40, 'radius': 0.30, 'wheel_x': 0.70, 'tyre': 0.8, 'half': (0.77, 0.64), 'front': (0.98, 0.50), 'back': (-1.46, -1.22), 'pillar': (0.30, 0.26),
                'bench': 0.22, 'bumper': 'Chrome', 'spokes': 0, 'face': 'chrome', 'tail': 0.15,
                'top': [(-1.99, 0.80), (-1.95, 0.86), (-1.85, 0.885), (-1.4, 0.90), (0.6, 0.905), (0.98, 0.90), (1.45, 0.875), (1.78, 0.85), (1.93, 0.815), (1.99, 0.75)]},
    # --- Gama alta.
    # Berlina de representación: larga, capó alto y parrilla de columnas.
    'limousine': {'rear': -2.62, 'nose': 2.40, 'wheel_z': 1.42, 'roof': 1.49, 'lift': 0.03, 'radius': 0.36, 'wheel_x': 0.745, 'half': (0.785, 0.62), 'front': (0.98, 0.34),
                  'back': (-1.86, -1.40), 'pillar': (0.62, 0.50), 'bumper': 'Paint', 'spokes': 16, 'face': 'lux', 'tail': 0.24, 'bench': 0.0,
                  'top': [(-1.99, 0.80), (-1.94, 0.875), (-1.82, 0.915), (-1.4, 0.945), (0.6, 0.93), (0.98, 0.945), (1.45, 0.94), (1.78, 0.925), (1.93, 0.905), (1.99, 0.86)]},
    # Superdeportivo de motor central: cuña, cabina adelantada y alerón.
    'hypercar': {'rear': -2.12, 'nose': 2.18, 'wheel_z': 1.32, 'roof': 1.32, 'lift': -0.05, 'radius': 0.32, 'wheel_x': 0.77, 'tyre': 1.45, 'half': (0.775, 0.50), 'front': (1.10, 0.10),
                 'back': (-1.95, -0.72), 'pillar': (1.12, 0.26), 'bench': 0.20, 'bumper': 'Paint', 'spokes': 14, 'doors': 2, 'face': 'slim', 'tail': 0.05, 'sport': True, 'wing': True,
                 'top': [(-1.99, 0.90), (-1.94, 0.975), (-1.82, 1.0), (-1.4, 0.985), (-0.6, 0.925), (0.6, 0.905), (0.98, 0.895), (1.30, 0.895), (1.55, 0.83), (1.80, 0.69), (1.93, 0.605), (1.99, 0.55)]},
    # Todoterreno de lujo: cuadrado, cromado y con llanta grande.
    'grandtour': {'rear': -2.24, 'nose': 2.14, 'wheel_z': 1.34, 'roof': 1.62, 'lift': 0.13, 'radius': 0.40, 'wheel_x': 0.755, 'tyre': 1.2, 'half': (0.785, 0.69), 'front': (0.98, 0.52),
                  'back': (-2.12, -2.00), 'pillar': (0.36, 0.34), 'bumper': 'Paint', 'spokes': 12, 'face': 'lux', 'tail': 0.36, 'rails': True, 'contrast': True,
                  'top': [(-1.99, 0.86), (-1.94, 0.915), (-1.82, 0.935), (-1.4, 0.935), (0.6, 0.93), (0.98, 0.955), (1.45, 0.95), (1.78, 0.94), (1.93, 0.92), (1.99, 0.87)]},
    # --- Con aire a coches conocidos, por la silueta.
    # Deportivo de motor trasero: faros redondos en las aletas y espalda continua.
    'turbo': {'rear': -2.08, 'nose': 2.06, 'roof': 1.36, 'lift': -0.03, 'radius': 0.32, 'wheel_x': 0.755, 'tyre': 1.25, 'half': (0.775, 0.555), 'front': (0.98, 0.26),
                'back': (-1.84, -0.74), 'pillar': (0.92, 0.28), 'bench': 0.18, 'bumper': 'Paint', 'spokes': 5, 'doors': 2, 'face': 'bare', 'tail': 0.05, 'sport': True, 'lamp': (0.54, 0.69, 0.20, 0.13),
                'top': [(-1.99, 0.72), (-1.94, 0.80), (-1.82, 0.875), (-1.4, 0.925), (0.6, 0.905), (0.98, 0.89), (1.25, 0.885), (1.50, 0.84), (1.78, 0.71), (1.93, 0.635), (1.99, 0.58)]},
    # Cupé americano de los sesenta: capó larguísimo y parrilla de lado a lado.
    'muscle': {'rear': -2.34, 'nose': 2.46, 'wheel_z': 1.42, 'roof': 1.38, 'lift': 0.0, 'radius': 0.34, 'wheel_x': 0.75, 'tyre': 1.25, 'half': (0.775, 0.58), 'front': (0.90, 0.30),
               'back': (-1.98, -0.86), 'pillar': (0.72, 0.42), 'bench': 0.14, 'bumper': 'Chrome', 'spokes': 5, 'doors': 2, 'face': 'muscle', 'tail': 0.14, 'lamp': (0.60, 0.67, 0.15, -0.045),
               'top': [(-1.99, 0.84), (-1.94, 0.895), (-1.82, 0.91), (-1.4, 0.925), (0.6, 0.905), (0.98, 0.915), (1.45, 0.895), (1.78, 0.865), (1.93, 0.835), (1.99, 0.78)]},
    # Popular redondo de motor trasero.
    'bubble': {'rear': -2.00, 'nose': 1.98, 'roof': 1.49, 'radius': 0.325, 'wheel_x': 0.72, 'tyre': 0.8, 'half': (0.75, 0.52), 'front': (0.92, 0.56),
               'back': (-1.70, -0.84), 'pillar': (0.70, 0.36), 'bench': 0.14, 'bumper': 'Chrome', 'spokes': 0, 'doors': 2, 'face': 'bare', 'tail': 0.13, 'lamp': (0.55, 0.65, 0.19, 0.045), 'back_y': -0.09,
               'top': [(-1.99, 0.58), (-1.93, 0.71), (-1.80, 0.85), (-1.55, 0.915), (0.6, 0.905), (0.98, 0.905), (1.35, 0.875), (1.65, 0.79), (1.88, 0.66), (1.99, 0.52)]},
    # El que motorizó España: diminuto y redondeado.
    'sixties': {'rear': -1.68, 'nose': 1.72, 'wheel_z': 1.10, 'roof': 1.44, 'radius': 0.275, 'wheel_x': 0.69, 'tyre': 0.75, 'half': (0.745, 0.58), 'front': (0.92, 0.52),
                'back': (-1.46, -0.96), 'pillar': (0.52, 0.34), 'bench': 0.24, 'bumper': 'Chrome', 'spokes': 0, 'doors': 2, 'face': 'bare', 'tail': 0.11, 'lamp': (0.52, 0.66, 0.16, 0.0), 'back_y': -0.05,
                'top': [(-1.99, 0.66), (-1.93, 0.75), (-1.80, 0.84), (-1.4, 0.90), (0.6, 0.905), (0.98, 0.90), (1.40, 0.865), (1.70, 0.79), (1.90, 0.69), (1.99, 0.58)]},
    # Utilitario inglés: ruedas en las esquinas y techo de otro color.
    'british': {'rear': -1.72, 'nose': 1.80, 'wheel_z': 1.22, 'roof': 1.41, 'radius': 0.305, 'wheel_x': 0.735, 'tyre': 1.05, 'half': (0.775, 0.65), 'front': (0.98, 0.56), 'back': (-1.62, -1.44), 'pillar': (0.32, 0.30),
                'bench': 0.14, 'bumper': 'Paint', 'spokes': 8, 'doors': 2, 'face': 'british', 'tail': 0.21, 'contrast': True, 'lamp': (0.53, 0.69, 0.21, -0.01),
                'top': [(-1.99, 0.82), (-1.94, 0.88), (-1.82, 0.915), (-1.4, 0.93), (0.6, 0.915), (0.98, 0.915), (1.45, 0.89), (1.78, 0.845), (1.93, 0.78), (1.99, 0.70)]},
    # --- Hinode, casa japonesa inventada.
    # El Sora: utilitario actual, corto y con el morro alto.
    'sora': {'make': 'hinode', 'rear': -1.90, 'nose': 1.98, 'wheel_z': 1.27, 'roof': 1.50, 'radius': 0.315, 'rim': 1.14, 'wheel_x': 0.752, 'half': (0.785, 0.61), 'front': (0.98, 0.26), 'back': (-1.80, -1.46), 'pillar': (0.46, 0.50),
             'bench': 0.16, 'bumper': None, 'spokes': 10, 'face': 'hatch', 'width': BLUNT,
             'top': [(-1.99, 0.88), (-1.94, 0.95), (-1.82, 0.97), (-1.4, 0.95), (0.6, 0.905), (0.98, 0.925), (1.45, 0.915), (1.78, 0.865), (1.93, 0.80), (1.99, 0.73)]},
    # El Nami: híbrido en cuña, de parabrisas tendidísimo y espalda en una sola línea.
    'nami': {'make': 'hinode', 'rear': -2.24, 'nose': 2.24, 'wheel_z': 1.38, 'roof': 1.435, 'radius': 0.335, 'rim': 1.18, 'wheel_x': 0.755, 'half': (0.785, 0.575), 'front': (1.10, -0.02), 'back': (-2.14, -1.10), 'pillar': (0.66, 0.40),
             'bench': 0.14, 'bumper': None, 'spokes': 5, 'face': 'hatch', 'width': BLUNT,
             'top': [(-1.99, 0.90), (-1.94, 0.985), (-1.82, 1.0), (-1.4, 0.96), (0.6, 0.905), (0.98, 0.90), (1.45, 0.85), (1.78, 0.77), (1.93, 0.71), (1.99, 0.65)]},
    # El Tora: cupé ligero de los ochenta, de aristas vivas y portón tendido.
    'tora': {'make': 'hinode', 'rear': -2.06, 'nose': 2.10, 'wheel_z': 1.20, 'roof': 1.33, 'lift': -0.02, 'radius': 0.295, 'rim': 1.05, 'wheel_x': 0.735, 'tyre': 1.0, 'half': (0.775, 0.585), 'front': (0.98, 0.22), 'back': (-1.80, -0.98), 'pillar': (0.62, 0.34),
             'bench': 0.20, 'spokes': 8, 'doors': 2, 'face': 'square', 'tail': 0.14, 'width': BLUNT,
             'top': [(-1.99, 0.86), (-1.95, 0.935), (-1.85, 0.95), (-1.4, 0.93), (0.6, 0.905), (0.98, 0.895), (1.45, 0.86), (1.78, 0.825), (1.94, 0.80), (1.99, 0.775)]},
    # El Yama: todoterreno grande de los noventa, el que llega adonde no hay camino.
    'yama': {'make': 'hinode', 'rear': -2.36, 'nose': 2.24, 'wheel_z': 1.42, 'roof': 1.62, 'lift': 0.15, 'radius': 0.39, 'wheel_x': 0.76, 'tyre': 1.2, 'half': (0.79, 0.67), 'front': (0.98, 0.44), 'back': (-2.24, -2.06), 'pillar': (0.36, 0.34),
             'bumper': 'Chrome', 'spokes': 6, 'face': 'square', 'tail': 0.22, 'rails': True, 'clad': True, 'width': BLUNT,
             'top': [(-1.99, 0.86), (-1.94, 0.915), (-1.82, 0.935), (-1.4, 0.93), (0.6, 0.915), (0.98, 0.93), (1.45, 0.92), (1.78, 0.90), (1.94, 0.875), (1.99, 0.82)]},
    # --- Españolas inventadas. Dehesa: el todoterreno de finca, todo chapa plana.
    'encina': {'make': 'dehesa', 'rear': -1.78, 'nose': 1.86, 'wheel_z': 1.13, 'roof': 1.62, 'lift': 0.16, 'radius': 0.37, 'wheel_x': 0.73, 'tyre': 1.0, 'half': (0.785, 0.735), 'front': (0.90, 0.74), 'back': (-1.72, -1.69), 'pillar': (0.24, 0.22),
               'spokes': 0, 'doors': 2, 'rough': True, 'contrast': True, 'bench': 0.24, 'lamp': (0.56, 0.68, 0.165, -0.03), 'width': BLUNT,
               'top': [(-1.99, 0.86), (-1.95, 0.90), (-1.85, 0.905), (-1.4, 0.905), (0.6, 0.905), (0.98, 0.925), (1.45, 0.925), (1.78, 0.92), (1.94, 0.905), (1.99, 0.86)]},
    # Cigüeña: la casa de los camiones y de un deportivo carísimo. La Romera, furgoneta de morro chato de los sesenta.
    'romera': {'glass': 0.63, 'brow': 0.26, 'make': 'ciguena', 'rear': -2.24, 'nose': 1.94, 'wheel_z': 1.27, 'roof': 1.80, 'radius': 0.305, 'wheel_x': 0.715, 'tyre': 0.85, 'half': (0.785, 0.69), 'front': (1.40, 0.92), 'back': (-2.15, -2.06), 'pillar': (0.34, 0.32),
               'cargo': True, 'spokes': 0, 'face': 'round', 'bumper': 'Chrome', 'contrast': True, 'lamp': (0.53, 0.68, 0.19, 0.0), 'width': VAN,
               'top': [(-1.99, 0.84), (-1.94, 0.89), (-1.82, 0.91), (-1.4, 0.915), (0.6, 0.905), (0.98, 0.92), (1.42, 0.975), (1.66, 0.965), (1.82, 0.93), (1.93, 0.86), (1.99, 0.76)]},
    # La Centella: cupé de los cincuenta, capó larguísimo y cabina atrás.
    'centella': {'make': 'ciguena', 'rear': -2.00, 'nose': 2.20, 'wheel_z': 1.25, 'roof': 1.31, 'lift': -0.03, 'radius': 0.325, 'wheel_x': 0.745, 'tyre': 0.9, 'half': (0.75, 0.50), 'front': (0.86, 0.32), 'back': (-1.76, -0.80), 'pillar': (0.76, 0.34),
                 'bench': 0.20, 'bumper': None, 'spokes': 16, 'doors': 2, 'face': 'british', 'tail': 0.11, 'lamp': (0.53, 0.70, 0.18, 0.02), 'back_y': -0.04,
                 'top': [(-1.99, 0.66), (-1.93, 0.76), (-1.80, 0.86), (-1.4, 0.93), (0.6, 0.905), (0.98, 0.915), (1.45, 0.915), (1.75, 0.875), (1.93, 0.79), (1.99, 0.70)]},
}
S = {**BASE, **SPECS[KIND]}
REAR = S['rear'] + 1.99
FRONT = S['nose'] - 1.99
FACE = S['face']
LIFT = S['lift']
# Coches de hoy: sin molduras ni parachoques aparte, con el frontal pegado a la chapa.
NOW = FACE in ('modern', 'hatch')
MAKE = S['make']
# Los compactos de Hinode comparten frontal: boca grande abajo y faros en cuña unidos por una lama.
EAST = MAKE == 'hinode' and FACE == 'hatch'
# Los humildes de la casa Almena: frontal de faros rectangulares pegado a la chapa.
PLAIN = FACE in ('square', 'nineties')
# Furgones con el parabrisas muy adelantado.
DEEP = S['front'][0] > 1.3
# Furgonetas actuales: alero, faros altos en las esquinas y defensas de plástico.
FLEET = FACE == 'van'
BELT, ROOF = S['belt'], S['roof']

def curve(points, x):
    """Interpolación suave de Hermite por puntos (x, y) crecientes."""
    if x <= points[0][0]:
        return points[0][1]
    for i in range(len(points) - 1):
        (x0, y0), (x1, y1) = points[i], points[i + 1]
        if x <= x1:
            def slope(k):
                if k <= 0 or k >= len(points) - 1:
                    return 0.0
                return (points[k + 1][1] - points[k - 1][1]) / (points[k + 1][0] - points[k - 1][0])
            h = x1 - x0
            t = (x - x0) / h
            m0, m1 = slope(i) * h, slope(i + 1) * h
            return ((2 * t ** 3 - 3 * t ** 2 + 1) * y0 + (t ** 3 - 2 * t ** 2 + t) * m0
                    + (-2 * t ** 3 + 3 * t ** 2) * y1 + (t ** 3 - t ** 2) * m1)
    return points[-1][1]


def chaikin(points, n):
    for _ in range(n):
        out = [points[0]]
        for a, b in zip(points, points[1:]):
            out.append(tuple(lerp(u, v, 0.25) for u, v in zip(a, b)))
            out.append(tuple(lerp(u, v, 0.75) for u, v in zip(a, b)))
        out.append(points[-1])
        points = out
    return points


# ---------------------------------------------------------------- carrocería
WIDTH = [(-1.99, 0.66), (-1.93, 0.735), (-1.78, 0.79), (-1.3, 0.835), (0, 0.845), (1.25, 0.835), (1.65, 0.785), (1.88, 0.71), (1.99, 0.62)]
TOP = [(-1.99, 0.80), (-1.94, 0.865), (-1.82, 0.915), (-1.4, 0.93), (0.6, 0.905), (0.98, 0.895), (1.45, 0.835), (1.78, 0.765), (1.93, 0.70), (1.99, 0.645)]
BOTTOM = [(-1.99, 0.40), (-1.93, 0.33), (-1.7, 0.25), (-1.2, 0.2), (1.2, 0.2), (1.7, 0.24), (1.93, 0.30), (1.99, 0.37)]


if FACE == 'hatch':
    # El frontal baja hasta el labio: la boca y el faldón se apoyan en la chapa.
    BOTTOM = [(-1.99, 0.29), (-1.93, 0.265), (-1.7, 0.23), (-1.2, 0.2), (1.2, 0.2), (1.7, 0.225), (1.93, 0.25), (1.99, 0.265)]
if S['top']:
    TOP = S['top']
if S['width']:
    WIDTH = S['width']


def section(z):
    # La trasera se estira o encoge sin tocar las curvas.
    if z < -1.3:
        z = -1.3 + (z + 1.3) * 0.69 / (-S['rear'] - 1.3)
    elif z > 1.3:
        z = 1.3 + (z - 1.3) * 0.69 / (S['nose'] - 1.3)
    w, t, b = curve(WIDTH, z), curve(TOP, z), curve(BOTTOM, z)
    side = lambda k: b + (t - b) * k
    pts = [(0, b), (w * 0.62, b), (w * 0.93, b), (w * 0.965, side(0.12)), (w * 0.995, side(0.38)), (w * 1.0, side(0.52)),
           (w * 1.0, side(0.66)), (w * 0.985, side(0.70)), (w * 0.965, side(0.86)), (w * 0.93, side(0.985)), (w * 0.8, t + 0.004),
           (w * 0.45, t + 0.016), (0, t + 0.022)]
    if FLEET:
        # Sin hombro: el costado sube recto hasta la cabina, con un nervio a media altura.
        k = max(0.0, min(1.0, (1.5 - z) / 0.5))
        for i, wide in ((7, 0.995), (8, 0.99), (9, 0.985), (10, 0.95)):
            pts[i] = (lerp(pts[i][0], w * wide, k), pts[i][1])
        pts[5] = (w * lerp(1.0, 0.985, k), pts[5][1])
    if FACE == 'hatch':
        # Hombro marcado y puertas hundidas por debajo, que se pierden al llegar a las ruedas.
        k = max(0.0, 1 - (abs(z) / 1.02) ** 4)
        for i, dent in ((3, 0.0), (4, 0.030), (5, 0.036), (6, 0.014), (7, -0.012), (8, 0.004)):
            pts[i] = (pts[i][0] - w * dent * k, pts[i][1])
    return chaikin(pts, 1)


stations = [z + REAR for z in (-1.99, -1.975, -1.94, -1.89, -1.82, -1.72)] + [lerp(-1.62 + REAR, 1.53 + FRONT, i / 24) for i in range(25)] \
    + [z + FRONT for z in (1.62, 1.72, 1.82, 1.89, 1.94, 1.975, 1.99)]
rings = []
for z in stations:
    half = section(z)
    rings.append([(x, y, z) for x, y in half] + [(-x, y, z) for x, y in reversed(half[1:-1])])
n = len(rings[0])
verts = [v for r in rings for v in r]
faces = []
for i in range(len(rings) - 1):
    for k in range(n):
        a, b = i * n + k, i * n + (k + 1) % n
        faces.append((a, b, b + n, a + n))
faces.append(tuple(range(n)))
faces.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
body = make('Body', verts, faces, 'Paint', 30)

WHEEL_X, WHEEL_Z, RADIUS = S['wheel_x'], S['wheel_z'], S['radius']
ARCH_Y, ARCH_R = RADIUS - LIFT + 0.03, RADIUS + 0.068
# Pasos de rueda: se vacían con un cilindro que deja el interior en negro.
body.data.materials.append(MAT['Gap'])
for wz in (-WHEEL_Z, WHEEL_Z):
    for s in (-1, 1):
        ring = []
        for x in (s * 0.5, s * 1.1):
            ring.append([(x, ARCH_Y + math.sin(a) * ARCH_R, wz + math.cos(a) * ARCH_R) for a in [i / 32 * math.tau for i in range(32)]])
        v = ring[0] + ring[1]
        f = [(i, (i + 1) % 32, 32 + (i + 1) % 32, 32 + i) for i in range(32)] + [tuple(range(32)), tuple(range(32, 64))]
        cutter = make('cutter', v, f, 'Gap')
        mod = body.modifiers.new('arch', 'BOOLEAN')
        mod.object = cutter
        mod.operation = 'DIFFERENCE'
        mod.solver = 'EXACT'
        mod.material_mode = 'TRANSFER'
        bpy.context.view_layer.objects.active = body
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter)
# Habitáculo vaciado: delante, entre los pasos de rueda traseros y por encima de ellos.
body.data.materials.append(MAT['Interior'])
hold = max(-1.60, S['back'][0] + 0.10)
OVER = BELT + 0.145
rooms = ((0.70, 0.235, OVER, -0.80, 0.80),) if S['cargo'] or S['bed'] else (
    (0.70, 0.235, 1.05, -0.80 if S['rough'] else -0.855, 0.80), (0.485, 0.30, 1.05, hold + 0.02, -0.78), (0.68, 0.76, 1.05, hold, -0.76))
if S['cargo']:
    # La carga: suelo bajo entre las ruedas y un poyete corrido a cada lado para sentarse.
    rooms += ((0.485, 0.30, OVER, S['back'][0] + 0.035, -0.775), (0.70, 0.70, OVER, S['back'][0] + 0.035, -0.775))
if S['bed']:
    # La caja, con los pasos de rueda dentro.
    rooms += ((0.485, 0.46, 1.1, S['rear'] + 0.09, -0.98), (0.70, 0.76, 1.1, S['rear'] + 0.09, -0.975))
for (x, y0, y1, z0, z1) in rooms:
    v = [(sx * x, y, z) for y in (y0, y1) for sx, z in ((-1, z0), (1, z0), (1, z1), (-1, z1))]
    cutter = make('cutter', v, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'Interior', smooth=False)
    mod = body.modifiers.new('cabin', 'BOOLEAN')
    mod.object = cutter
    mod.operation = 'DIFFERENCE'
    mod.solver = 'EXACT'
    mod.material_mode = 'TRANSFER'
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter)
finish(body, 30, recalc=False)


def side_x(z, y):
    """Medio ancho de la carrocería a una altura dada."""
    pts = section(z)
    best = 0
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if min(y0, y1) <= y <= max(y0, y1) and abs(y1 - y0) > 1e-6:
            best = max(best, lerp(x0, x1, (y - y0) / (y1 - y0)))
    return best


# Labio de los pasos de rueda y juntas de las puertas.
for s in (-1, 1):
    for wz in (-WHEEL_Z, WHEEL_Z):
        path = []
        for i in range(21):
            a = lerp(-0.22, math.pi + 0.22, i / 20)
            y, z = ARCH_Y + math.sin(a) * (ARCH_R + 0.007), wz + math.cos(a) * (ARCH_R + 0.007)
            path.append((s * (side_x(z, y) + 0.001), y, z))
        tube('lip', path, 0.034 if S['rough'] or S['clad'] else 0.017, 'Trim' if S['rough'] or S['clad'] else 'Paint')

    def seam(points, r=0.0045, mat='Gap'):
        path = []
        for (z0, y0), (z1, y1) in zip(points, points[1:]):
            for i in range(5):
                z, y = lerp(z0, z1, i / 4), lerp(y0, y1, i / 4)
                path.append((s * (side_x(z, y) + 0.0005), y, z))
        tube('seam', path, r, mat, sides=4)
    ARCH = WHEEL_Z - ARCH_R - 0.06
    if FLEET:
        # Puerta hasta el paso de rueda y corredera de borde recto; por dentro del marco siguen en la cabina.
        lead = min(ARCH, 1.02)
        seam([(lead, BELT - 0.01), (lead, 0.62), (lead - 0.10, 0.31), (-0.30, 0.31), (-0.30, BELT - 0.01)])
        if ARCH > 1.12:
            seam([(-0.30, 0.31), (-1.20, 0.31), (-1.20, BELT - 0.01)])
        else:
            seam([(-0.30, 0.31), (-ARCH + 0.10, 0.31), (-ARCH, 0.52), (-1.10, 0.76), (-1.20, 0.86), (-1.20, BELT - 0.01)])
    else:
        seam([(0.80, 0.88), (0.80, 0.46), (0.72, 0.30), (-0.30, 0.30)])
    if FLEET:
        pass
    elif S['doors'] == 4:
        seam([(-0.30, 0.89), (-0.30, 0.30), (-0.74, 0.30), (-0.82, 0.42)])
    else:
        seam([(-0.30, 0.89), (-0.30, 0.30)])
    if S['cargo']:
        # Puerta corredera: junta hasta el techo y carril.
        def wall(z, v):
            t = max(0.0, (v - S['glass']) / (1 - S['glass']))
            return S['half'][0] + (S['half'][1] - S['half'][0]) * v ** 1.12 - 0.075 * t ** 2
        # Contorno de la puerta por encima de la luna, que no llega al techo.
        RISE = ROOF - 0.055 - BELT
        over = (S['door_glass'][1] if S['door_glass'] else S['glass']) + 0.07 / RISE
        lead = S['front'][0] + (S['front'][1] - S['front'][0]) * over - S['quarter'] + 0.02
        slope = 0.98 if FLEET else 1.0
        line = lambda pts: tube('seam', [(s * (wall(z, v) * (1 + 0.012 * math.sin(math.pi * v)) * (1 - 0.02 * abs(z + 0.3)) + 0.003), BELT + RISE * v, z) for z, v in pts], 0.0045, 'Gap', sides=4)
        line([(-0.33, over), (lead - 0.06, over)])
        for z in (-0.30, -1.20):
            top = over if z > -1 else 0.90
            line([(z, top * i / 8) for i in range(9)])
        if FLEET:
            line([(lerp(-0.30, -1.20, i / 4), 0.90) for i in range(5)])
        rail = BELT - 0.035
        tube('rail', [(s * (side_x(z, rail) + 0.004), rail, z) for z in (-1.24, -1.55, S['back'][0] + 0.36)], 0.011, 'Gap' if FLEET else 'Trim')
    if not S['bed'] and not FLEET:
        seam([(-0.98, 0.72), (-1.06, 0.80), (-1.10, 0.90)])
    # Moldura de goma a media altura y taloneras.
    for z0, z1 in ((-0.26, 0.76), (-0.80, -0.34)):
        path = [(s * (side_x(lerp(z0, z1, i / 12), 0.55) + 0.004), 0.55, lerp(z0, z1, i / 12)) for i in range(13)]
        if FACE not in ('slim', 'round', 'bare', 'lux', 'british', 'modern', 'hatch', 'van'):
            tube('moulding', path, 0.012 if FACE == 'chrome' else 0.019, 'Chrome' if FACE == 'chrome' else 'Trim')
    if FLEET:
        # Protección ancha de plástico, baja y de rueda a rueda.
        for z0, z1 in ((-0.27, ARCH - 0.05), (-ARCH + 0.05, -0.33)):
            v = [(s * (side_x(z, y) + o), y, z) for z in [lerp(z0, z1, i / 8) for i in range(9)] for y, o in ((0.385, -0.004), (0.395, 0.012), (0.485, 0.012), (0.495, -0.004))]
            make('guard', v, [(i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4) for i in range(8) for k in range(3)] + [(0, 1, 2, 3), (32, 33, 34, 35)], 'Trim', 30)
    path = [(s * (side_x(lerp(-0.82, 0.82, i / 12), 0.26) - 0.004), 0.25, lerp(-0.82, 0.82, i / 12)) for i in range(13)]
    tube('sill', path, 0.05 if S['clad'] or S['sport'] else 0.032, 'Paint' if FACE == 'hatch' else 'Trim')
    for z in (-0.18, -0.43 if FLEET else -0.68)[:S['doors'] // 2]:
        grip = BELT - 0.115
        rbox('handle', (0.03, 0.15, 0.035) if FLEET else (0.03, 0.028, 0.15), (s * (side_x(z, grip) + 0.008), grip - (0.05 if FLEET else 0), z), 'Paint' if FACE == 'hatch' else 'Trim', 0.012)
    # Retrovisor; en las furgonetas, alto y de plástico negro.
    if FLEET:
        mz = S['front'][0] - S['quarter'] - 0.08
        rbox('mirror-arm', (0.12, 0.05, 0.06), (s * 0.87, BELT + 0.11, mz), 'Trim', 0.014)
        rbox('mirror', (0.17, 0.25, 0.10), (s * 0.965, BELT + 0.19, mz), 'Trim', 0.045, (0, s * 0.15, 0), 4)
        rbox('mirror-glass', (0.135, 0.205, 0.01), (s * 0.958, BELT + 0.19, mz - 0.048), 'Chrome', 0.004, (0, s * 0.15, 0))
        continue
    rbox('mirror-arm', (0.12, 0.03, 0.05), (s * 0.80, 0.955, 0.60), 'Trim', 0.012)
    rbox('mirror', (0.17, 0.115, 0.09), (s * 0.905, 0.985, 0.60), 'Trim' if FACE == 'hatch' else 'Paint', 0.04, (0, s * 0.15, 0), 4)
    rbox('mirror-glass', (0.135, 0.085, 0.01), (s * 0.90, 0.985, 0.553), 'Chrome', 0.004, (0, s * 0.15, 0))

# ------------------------------------------------------------------- cabina


def above_glass(v):
    return max(0.0, (v - S['glass']) / (1 - S['glass'])) if S['glass'] else 0.0


def half_at(v):
    """Media anchura de la cabina; en los furgones, el costado se cierra hacia el techo."""
    return lerp(*S['half'], v ** 1.12) - 0.075 * above_glass(v) ** 2


def outline(v):
    """Media planta de la cabina a la altura relativa v, de delante a atrás."""
    w = half_at(v)
    zf, zr = lerp(*S['front'], v) - S['brow'] * above_glass(v) ** 1.7, lerp(*S['back'], v ** 1.3)
    out = []
    def run(a, b, count, tag):
        for i in range(count):
            t = i / count
            out.append((lerp(a[0], b[0], t), lerp(a[1], b[1], t), tag))
    front = lambda x: zf - 0.12 * (x / w) ** 2
    for i in range(8):
        x = w * 0.86 * i / 8
        out.append((x, front(x), 'screen'))
    a0 = (w * 0.86, front(w * 0.86))
    a1 = (w * 0.985, zf - (lerp(S['quarter'], 0.30, min(1, v / S['glass'])) if FLEET else 0.22))
    mid = (w * 0.955, zf - 0.135)
    run(a0, mid, 2, 'pillar')
    run(mid, a1, 2, 'pillar')
    zb = lerp(-0.27, -0.36, v)
    zc = zr + lerp(*S['pillar'], v)
    bow = lambda z: w * (1.0 - 0.02 * abs(z - zb))
    def side(z0, z1, count, tag):
        for i in range(count):
            z = lerp(z0, z1, i / count)
            out.append((a1[0] if (i == 0 and tag == 'front') else bow(z), z, tag))
    side(a1[1], zb + 0.035, 7, 'front')
    side(zb + 0.035, zb - 0.035, 1, 'pillar')
    side(zb - 0.035, zc, 5, 'pillar' if S['cargo'] and KIND != 'furgon' else 'rear')
    c0, c1, c2 = (bow(zc), zc), (w * 0.93, zr + 0.10), (w * 0.80, zr + 0.03)
    run(c0, c1, 4, 'pillar')
    run(c1, c2, 3, 'pillar')
    for i in range(7):
        t = i / 6
        x = w * 0.80 * (1 - t)
        out.append((x, zr + 0.03 * (x / (w * 0.8)) ** 2, 'pillar' if S['cargo'] and KIND != 'furgon' else 'back'))
    return out


rows = [0, 0.05, 0.10, 0.25, 0.4, 0.55, 0.7, 0.82, 0.885, 0.94, 0.975, 1.0]
if S['glass']:
    g = S['glass']
    rows = [0, 0.03, 0.06] + [lerp(0.06, g, i / 6) for i in range(1, 7)] + [lerp(g, 1, t) for t in (0.2, 0.4, 0.6, 0.78, 0.92, 1.0)]
grid, tags = [], None
G0, G1 = 2, 8  # filas acristaladas
SPAN = {}
if S['door_glass']:
    # El parabrisas arranca del capó y sube más que las lunas de los lados.
    sill, head = S['door_glass']
    rows = [0, 0.025] + [lerp(sill, head, i / 5) for i in range(6)] + [S['glass']] + [lerp(S['glass'], 1, t) for t in (0.2, 0.4, 0.6, 0.78, 0.92, 1.0)]
    SPAN = {'screen': (1, 8), 'back': (3, 7)}
    G0, G1 = 2, 7
span = lambda tag: SPAN.get(tag, (G0, G1))


def roofline(z, y, v):
    """Techo que cae hacia atrás y cintura que sube, en los compactos."""
    if S['step'] and v > 0:
        t = max(0.0, min(1.0, (-0.22 - z) / 0.62))
        return y + S['step'] * t * t * (3 - 2 * t) * v
    if FACE != 'hatch' or v == 0:
        return y
    drop, rise = 0.085 * max(0, (-0.35 - z) / 1.35) ** 1.8, 0.055 * max(0, min(1, (0.2 - z) / 1.6))
    return y + rise * (1 - v) - drop * v


for r, v in enumerate(rows):
    half = outline(min(v, 1))
    tags = [p[2] for p in half]
    y = lerp(BELT, ROOF - 0.055, v)
    pts = [(x, y, z) for x, z, _ in half]
    # Lateral abombado.
    bulge = 0.012 * math.sin(math.pi * v)
    pts = [(x * (1 + bulge), roofline(z, y, v), z) for x, y, z in pts]
    grid.append(pts + [(-x, y, z) for x, y, z in reversed(pts[1:-1])])
m = len(grid[0])
half_n = len(tags)
full_tags = tags[:-1] + list(reversed(tags[:-1]))
shell_f, shell_v = [], [p for row in grid for p in row]
glass_f = []
for r in range(len(rows) - 1):
    for k in range(m):
        quad = (r * m + k, r * m + (k + 1) % m, (r + 1) * m + (k + 1) % m, (r + 1) * m + k)
        window = full_tags[k] != 'pillar' and span(full_tags[k])[0] <= r < span(full_tags[k])[1]
        (glass_f if window else shell_f).append(quad)
# Techo: anillos que se cierran hacia el centro con una ligera bóveda.
top = grid[-1]
cz = sum(p[2] for p in top) / m
base = len(shell_v)
prev = (len(rows) - 1) * m
levels = [(0.975, 0.020), (0.93, 0.034), (0.8, 0.044), (0.6, 0.051), (0.35, 0.055), (0.12, 0.056)]
for s, up in levels:
    start = len(shell_v)
    shell_v += [(x * s, roofline(cz + (z - cz) * s, ROOF - 0.055, 1) + up, cz + (z - cz) * s) for x, y, z in top]
    for k in range(m):
        shell_f.append((prev + k, prev + (k + 1) % m, start + (k + 1) % m, start + k))
    prev = start
shell_f.append(tuple(prev + k for k in range(m)))
cabin = make('Cabin', shell_v, shell_f, 'Paint', 40)
# Grosor de los montantes, para que el hueco del cristal tenga canto.
mod = cabin.modifiers.new('t', 'SOLIDIFY')
mod.thickness = 0.028
mod.offset = -1
bpy.context.view_layer.objects.active = cabin
bpy.ops.object.modifier_apply(modifier='t')
if S['contrast']:
    # El techo, de otro color que la carrocería.
    MAT['Contrast'] = material('Contrast', (0.012, 0.012, 0.014) if KIND in ('grandtour', 'micro') else (0.82, 0.81, 0.77), 0.25)
    cabin.data.materials.append(MAT['Contrast'])
    slot = len(cabin.data.materials) - 1
    for p in cabin.data.polygons:
        if p.center.z > ROOF - 0.10:
            p.material_index = slot
finish(cabin, 40, recalc=False)
centre = Vector((0, 1.0, -0.6))
glass_v = []
for x, y, z in shell_v[:len(rows) * m]:
    d = Vector((x, 0, z + 0.55)).normalized() * 0.012
    glass_v.append((x - d.x, y, z - d.z))
# Cada luna es una pieza propia, para que se rompa sola.
SEPARATE = []
panes = {}
for quad in glass_f:
    k = quad[0] % m
    tag = full_tags[k]
    side = '' if tag in ('screen', 'back') else ('L' if shell_v[quad[0]][0] > 0 else 'R')
    panes.setdefault({'screen': 'Front', 'back': 'Back', 'front': 'Door', 'rear': 'Rear'}[tag] + side, []).append(quad)
for label, quads in panes.items():
    used = sorted({i for q in quads for i in q})
    at = {i: k for k, i in enumerate(used)}
    SEPARATE.append(make('Glass' + label, [glass_v[i] for i in used], [tuple(at[i] for i in q) for q in quads], 'Glass', 60))
# Goma alrededor de cada luna.
k = 0
while k < m:
    if full_tags[k] == 'pillar':
        k += 1
        continue
    start = k
    while k < m and full_tags[k] == full_tags[start]:
        k += 1
    if start == 0:
        continue  # el parabrisas envuelve el índice 0: se cierra al final
    cols = list(range(start, k + 1))
    if full_tags[start] == 'screen':
        cols = [c % m for c in range(start, m + 9)]
    g0, g1 = span(full_tags[start])
    loop = [grid[g0][c % m] for c in cols] + [grid[r][cols[-1] % m] for r in range(g0 + 1, g1)] \
        + [grid[g1][c % m] for c in reversed(cols)] + [grid[r][cols[0] % m] for r in range(g1 - 1, g0, -1)]
    tube('rubber', loop, 0.0105, 'Trim', True)

if FACE == 'hatch':
    # Montante central en negro: las dos lunas del costado parecen una.
    strip = [i for i, t in enumerate(tags) if t == 'pillar' and i > 12][:1]
    for sx in (-1, 1):
        a, b = strip[0], strip[0] + 1
        v = [(sx * (abs(grid[g][i][0]) + 0.004), grid[g][i][1], grid[g][i][2] + e) for g in range(G0, G1 + 1) for i, e in ((a, 0.012), (b, -0.012))]
        make('b-pillar', v, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(G1 - G0)], 'Trim', 60)

# Interior: salpicadero, asientos, puertas y mandos. El conductor va en +X.
UP = BELT - 0.905
rbox('dash', (1.40, 0.17 + UP, 0.30), (0, 0.845 + UP / 2, 0.69), 'Interior', 0.05, (0.12, 0, 0), 4)
rbox('dash-low', (1.36, 0.22, 0.16), (0, 0.66, 0.76), 'Interior', 0.03)
if DEEP:
    # El parabrisas arranca muy delante: el salpicadero llega hasta él.
    rbox('dash-deep', (1.40, 0.05, S['front'][0] - 0.74), (0, BELT + 0.004, (S['front'][0] + 0.72) / 2), 'Interior', 0.02, (0 if FLEET else -0.10, 0, 0))
rbox('cowl', (0.42, 0.075, 0.18), (0.34, 0.945, 0.63), 'Interior', 0.03)
for x in (0.27, 0.41):
    dial = [(x + math.cos(a) * 0.044, 0.93 + math.sin(a) * 0.030, 0.536) for a in [i / 14 * math.tau for i in range(14)]]
    make('dial', dial, [tuple(range(14))], 'Dial')
rbox('radio', (0.19, 0.06, 0.02), (0, 0.80, 0.545), 'Trim', 0.008)
rbox('radio-face', (0.12, 0.022, 0.01), (0, 0.81, 0.534), 'Dial', 0.003)
for x in (-0.58, -0.06, 0.06, 0.60):
    rbox('vent', (0.085, 0.04, 0.02), (x, 0.885, 0.548), 'Trim', 0.008)
rbox('glovebox', (0.36, 0.10, 0.015), (-0.40, 0.77, 0.553), 'Trim', 0.01)
rbox('tunnel', (0.17, 0.14, 1.35), (0, 0.30, 0.0), 'Interior', 0.04)
tube('gear', [(0, 0.36, 0.30), (0, 0.55, 0.25)], 0.009, 'Chrome')
rbox('gear-knob', (0.045, 0.055, 0.045), (0, 0.565, 0.246), 'Trim', 0.02)
rbox('handbrake', (0.03, 0.035, 0.22), (0, 0.42, -0.08), 'Trim', 0.012, (0.25, 0, 0))
for x in (0.26, 0.35, 0.45):
    rbox('pedal', (0.055, 0.075, 0.02), (x, 0.33, 0.70), 'Trim', 0.008, (-0.5, 0, 0))
for x in (-0.34, 0.34):
    rbox('seat-base', (0.46, 0.17, 0.50), (x, 0.355, -0.10), 'Seat', 0.06, (-0.10, 0, 0), 4)
    for e in (-1, 1):
        rbox('seat-side', (0.07, 0.20, 0.46), (x + e * 0.215, 0.375, -0.10), 'Interior', 0.03, (-0.10, 0, 0), 4)
        rbox('back-side', (0.07, 0.50, 0.14), (x + e * 0.205, 0.68, -0.395), 'Interior', 0.03, (-0.22, 0, 0), 4)
    rbox('seat-back', (0.44, 0.60, 0.13), (x, 0.72, -0.42), 'Seat', 0.05, (-0.22, 0, 0), 4)
    rbox('headrest', (0.25, 0.15, 0.09), (x, 1.11, -0.505), 'Seat', 0.04, (-0.15, 0, 0), 4)
    for e in (-0.05, 0.05):
        tube('post', [(x + e, 1.0, -0.48), (x + e, 1.07, -0.497)], 0.006, 'Chrome')
if S['cargo']:
    rbox('bulkhead', (1.28, S['roof'] - 0.50, 0.03), (0, (S['roof'] + 0.14) / 2, -0.76), 'Interior', 0.01)
    # Tablones del poyete y cuadernas del costado.
    long = -0.80 - S['back'][0] - 0.05
    for s in (-1, 1):
        rbox('plank', (0.25, 0.03, long), (s * 0.565, 0.715, -0.80 - long / 2), 'Seat', 0.01)
        for i in range(3):
            z = -0.80 - long * (i + 0.5) / 3
            tube('rib', [(s * (half_at(v) * (1 - 0.02 * abs(z + 0.3)) - 0.045), BELT + (ROOF - 0.055 - BELT) * v, z) for v in (0, 0.3, 0.6, 0.92)], 0.014, 'Interior', sides=4)
    for i in range(7):
        rbox('groove', (0.012, 0.006, long), (-0.42 + i * 0.14, 0.303, -0.80 - long / 2), 'Trim', 0.002, seg=1)
elif S['bed']:
    # Listones del suelo, barra antivuelco y remates de la caja.
    for i in range(9):
        rbox('slat', (0.05, 0.012, 1.12), (-0.42 + i * 0.105, 0.466, -1.60), 'Trim', 0.004, seg=1)
    tube('roll', [(-0.66, 0.80, -1.10), (-0.64, 1.36, -1.04), (-0.56, 1.43, -1.04), (0.56, 1.43, -1.04), (0.64, 1.36, -1.04), (0.66, 0.80, -1.10)], 0.028, 'Trim', sides=10)
    for s in (-1, 1):
        tube('brace', [(s * 0.60, 1.40, -1.05), (s * 0.67, 0.98, -1.55)], 0.022, 'Trim', sides=8)
        tube('bed-rail', [(s * 0.735, 1.0, z) for z in (-1.0, -1.5, -2.0, -2.16)], 0.02, 'Trim')
else:
    b = S['bench']
    rbox('bench', (0.95, 0.20, 0.46), (0, 0.42, -1.05 + b), 'Seat', 0.06, (-0.08, 0, 0), 4)
    rbox('bench-back', (1.26, 0.42, 0.13), (0, 0.80, -1.40 + b), 'Seat', 0.05, (-0.25, 0, 0), 4)
    for x in (-0.38, 0.38):
        rbox('bench-rest', (0.24, 0.12, 0.07), (x, 1.05, -1.47 + b), 'Seat', 0.03, (-0.2, 0, 0), 4)
    if not b:
        rbox('shelf', (1.30, 0.02, 0.32), (0, 0.925, -1.66), 'Interior', 0.006)
# Paneles de puerta, con su apoyabrazos y su tirador.
for s in (-1, 1):
    for z0, z1 in ((-0.24, 0.62),) if S['cargo'] or S['bed'] else ((-0.24, 0.62), (-0.80, -0.36)):
        mid, long = (z0 + z1) / 2, z1 - z0
        rbox('card', (0.025, 0.26, long), (s * 0.693, 0.70, mid), 'Seat', 0.012)
        rbox('rest', (0.06, 0.05, long * 0.62), (s * 0.67, 0.60, mid - 0.04), 'Interior', 0.02)
        rbox('pull', (0.02, 0.025, 0.09), (s * 0.675, 0.77, z1 - 0.12), 'Chrome', 0.008)
rbox('mirror-in', (0.20, 0.055, 0.025), (0, min(1.315, ROOF - 0.12), lerp(*S['front'], (min(1.315, ROOF - 0.12) - BELT) / (ROOF - 0.055 - BELT)) - 0.06), 'Trim', 0.015)
# El volante va a la izquierda del sentido de la marcha (+X en Three.js).
AXIS = Vector((0, 0.42, -0.91))
RIGHT = Vector((1, 0, 0))
UPWARD = AXIS.cross(RIGHT) * -1 if AXIS.cross(RIGHT).y < 0 else AXIS.cross(RIGHT)
HUB = Vector((0.34, 0.905, 0.31))
wheel_path = [tuple(HUB + (RIGHT * math.cos(i / 24 * math.tau) + UPWARD * math.sin(i / 24 * math.tau)) * 0.175) for i in range(24)]
steering = [tube('steering', wheel_path, 0.014, 'Trim', True, 8)]
for a in (0.1, math.pi - 0.1, -math.pi / 2):
    steering.append(tube('spoke', [tuple(HUB), tuple(HUB + (RIGHT * math.cos(a) + UPWARD * math.sin(a)) * 0.17)], 0.012, 'Trim'))
steering.append(rbox('hub', (0.10, 0.075, 0.05), tuple(HUB), 'Trim', 0.02, (-0.43, 0, 0), 3))
tube('column', [tuple(HUB), tuple(HUB - AXIS * -0.26)], 0.024, 'Interior')
bpy.ops.object.select_all(action='DESELECT')
for o in steering:
    o.select_set(True)
bpy.context.view_layer.objects.active = steering[0]
bpy.ops.object.join()
steering = steering[0]
steering.name = 'Steering'
# El origen, en el centro del aro y con su eje, para poder girarlo.
turn = (bl(HUB + AXIS) - bl(HUB)).to_track_quat('Z', 'Y')
steering.data.transform((Matrix.Translation(bl(HUB)) @ turn.to_matrix().to_4x4()).inverted())
steering.matrix_world = Matrix.Translation(bl(HUB)) @ turn.to_matrix().to_4x4()
SEPARATE.append(steering)

# ------------------------------------------------------- frontal y trasera
def bumper(sign, y, height):
    path = []
    for i in range(33):
        a = (i / 32 * 2 - 1) * math.pi / 2
        x = math.copysign(abs(math.sin(a)) ** 0.5 * (0.822 if PLAIN else 0.75), a)
        # Si la punta es más corta se encoge, para no tapar el paso de rueda.
        more = FRONT if sign > 0 else -REAR
        z = 1.62 + max(0, more) + (0.385 + min(0, more)) * max(0, math.cos(a)) ** 0.42
        path.append((x, z * sign))
    prof = [(0.0, -0.5), (0.038, -0.46), (0.052, -0.2), (0.052, 0.2), (0.035, 0.46), (0.0, 0.5)]
    v, f = [], []
    for i, (x, z) in enumerate(path):
        x0, z0 = path[max(0, i - 1)]
        x1, z1 = path[min(32, i + 1)]
        t = Vector((x1 - x0, 0, z1 - z0)).normalized()
        out = Vector((t.z, 0, -t.x))
        if out.dot(Vector((x, 0, z))) < 0:
            out = -out
        for o, h in prof:
            v.append((x + out.x * o, y + h * height, z + out.z * o))
    for i in range(32):
        for k in range(5):
            f.append((i * 6 + k, i * 6 + k + 1, i * 6 + 7 + k, i * 6 + 6 + k))
        f.append((i * 6 + 5, i * 6, i * 6 + 6, i * 6 + 11))
    f += [tuple(range(6)), tuple(range(32 * 6, 33 * 6))]
    make('bumper', v, f, S['bumper'], 35)


if S['bumper']:
    bumper(1, 0.425, 0.10 if S['bumper'] == 'Chrome' else 0.19)
    bumper(-1, 0.44, 0.10 if S['bumper'] == 'Chrome' else 0.19)


def outline_at(y, sign):
    """Contorno de media carrocería a esa altura, del eje hacia atrás: puntos (x, z) y lo recorrido hasta cada uno."""
    # Bajo el morro la chapa se mete: lo que cuelga ahí baja a plomo.
    y = max(y, 0.33 if FACE == 'hatch' else 0.385)
    zs = [z for z in (reversed(stations) if sign > 0 else stations) if z * sign > 0.9]
    pts = [(side_x(z, y), z) for z in zs]
    pts = [(0, pts[0][1])] + pts
    run = [0]
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        run.append(run[-1] + math.hypot(x1 - x0, z1 - z0))
    return pts, run


def on_edge(pts, run, at):
    for i in range(1, len(run)):
        if at <= run[i] or i == len(run) - 1:
            t = (at - run[i - 1]) / max(1e-9, run[i] - run[i - 1])
            return lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t)


def patch(name, sign, s0, s1, low, high, mat, off=0.008, n=16, m=4):
    """Pieza pegada a la curva del morro o de la trasera entre `low(t)` y `high(t)`, con el canto hundido en la
    chapa. `s0` y `s1` se miden sobre la chapa desde el eje, así que siguen por la aleta al doblar la esquina."""
    v, f = [], []
    for j in range(m + 3):
        for i in range(n + 3):
            t, u = max(0, min(1, (i - 1) / n)), max(0, min(1, (j - 1) / m))
            s, y = lerp(s0, s1, t), lerp(low(t), high(t), u)
            pts, run = outline_at(y, sign)
            x, z = on_edge(pts, run, abs(s))
            (xa, za), (xb, zb) = on_edge(pts, run, max(0, abs(s) - 0.025)), on_edge(pts, run, abs(s) + 0.025)
            d = math.hypot(xb - xa, zb - za)
            nx, nz = -sign * (zb - za) / d, sign * (xb - xa) / d
            o = -0.012 if i in (0, n + 2) or j in (0, m + 2) else off
            v.append((math.copysign(x + nx * o, s), y, z + nz * o))
    w = n + 3
    for j in range(m + 2):
        for i in range(w - 1):
            a = j * w + i
            f.append((a, a + 1, a + w + 1, a + w))
    return make(name, v, f, mat, 50)


def flat(k):
    return lambda t: k


def ramp(a, b):
    return lambda t: lerp(a, b, t)

def on_skin(s, y, sign, off):
    """Punto a `s` metros del eje medidos sobre la chapa y `y` de alto, separado `off` de ella."""
    pts, run = outline_at(y, sign)
    x, z = on_edge(pts, run, abs(s))
    (xa, za), (xb, zb) = on_edge(pts, run, max(0, abs(s) - 0.025)), on_edge(pts, run, abs(s) + 0.025)
    d = math.hypot(xb - xa, zb - za)
    return math.copysign(x - sign * (zb - za) / d * off, s), y, z + sign * (xb - xa) / d * off


def stroke(name, sign, points, r, mat, off=0.012, closed=False):
    """Perfil fino que sigue la chapa por los puntos (s, y)."""
    path = []
    for (s0, y0), (s1, y1) in zip(points, points[1:] + points[:1] if closed else points[1:]):
        n = max(1, round(abs(s1 - s0) / 0.05))
        path += [on_skin(lerp(s0, s1, i / n), lerp(y0, y1, i / n), sign, off) for i in range(n)]
    if not closed:
        path.append(on_skin(*points[-1], sign, off))
    return tube(name, path, r, mat, closed)


def edge(points):
    """Borde a trozos rectos, de (s, y) en orden, como función del recorrido 0..1."""
    s0, s1 = points[0][0], points[-1][0]

    def at(t):
        s = lerp(s0, s1, t)
        for (a, ya), (b, yb) in zip(points, points[1:]):
            if min(a, b) - 1e-9 <= s <= max(a, b) + 1e-9:
                return lerp(ya, yb, (s - a) / (b - a))
        return points[-1][1]
    return at


def panel(name, sign, low, high, mat, off=0.008, n=24, m=4):
    return patch(name, sign, low[0][0], low[-1][0], edge(low), edge(high), mat, off, n, m)


def mesh_in(low, high, pitch, slope, r=0.0032, off=0.011):
    """Rejilla de rombos recortada entre dos bordes."""
    lo, hi, a, b = edge(low), edge(high), low[0][0], low[-1][0]
    for way in (-1, 1):
        k = a - 1.0
        while k < b + 1.0:
            run = []
            for i in range(121):
                y = lerp(0.26, 0.74, i / 120)
                s = k + way * (y - 0.26) / slope
                inside = a < s < b and lo((s - a) / (b - a)) + 0.004 < y < hi((s - a) / (b - a)) - 0.004
                if inside:
                    run.append((s, y))
                if (not inside or i == 120) and len(run) > 2:
                    stroke('mesh', 1, [run[0], run[-1]], r, 'Trim', off)
                if not inside:
                    run = []
            k += pitch


def mirrored(points):
    """Borde simétrico a partir de su mitad derecha, del eje hacia fuera."""
    return [(-s, y) for s, y in reversed(points) if s > 0] + points


def merlon(sign, y, k=1.0):
    """Escudo de la marca inventada: una almena."""
    z = on_skin(0.0, y, sign, 0.02)[2]
    for dx, dy, w, h in ((0, -0.016, 0.076, 0.022), (-0.028, 0.009, 0.02, 0.034), (0, 0.009, 0.02, 0.034), (0.028, 0.009, 0.02, 0.034)):
        rbox('badge', (w * k, h * k, 0.014), (dx * k, y + dy * k, z), 'Chrome', 0.003, seg=1)


def disc(name, cx, cy, z, r, a0, a1, mat, n=16):
    """Sector plano y grueso, mirando afuera."""
    ring = [(cx + math.cos(lerp(a0, a1, i / n)) * r, cy + math.sin(lerp(a0, a1, i / n)) * r) for i in range(n + 1)]
    v = [(x, y, z + e) for e in (-0.007, 0.007) for x, y in ring]
    k = n + 1
    make(name, v, [tuple(range(k)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)], mat, 30)


def emblem(sign, y, k=1.0):
    """Escudo de cada casa, todos inventados."""
    if MAKE == 'almena':
        merlon(sign, y, k)
        return
    z = on_skin(0.0, y, sign, 0.02)[2]
    if MAKE == 'hinode':
        # Un sol que asoma por el horizonte.
        disc('badge', 0, y - 0.006 * k, z, 0.030 * k, 0, math.pi, 'Chrome')
        for dy, w in ((-0.017, 0.092), (-0.030, 0.060)):
            rbox('badge', (w * k, 0.008 * k, 0.014), (0, y + dy * k, z), 'Chrome', 0.002, seg=1)
    elif MAKE == 'dehesa':
        # Una encina: copa y tronco.
        for dx, dy, r0 in ((-0.022, 0.006, 0.020), (0.022, 0.006, 0.020), (0, 0.018, 0.024)):
            disc('badge', dx * k, y + dy * k, z, r0 * k, 0, math.tau * 0.97, 'Chrome')
        rbox('badge', (0.012 * k, 0.045 * k, 0.014), (0, y - 0.020 * k, z), 'Chrome', 0.002, seg=1)
    else:
        # Dos alas abiertas.
        for s in (-1, 1):
            for i in range(3):
                rbox('badge', ((0.062 - i * 0.014) * k, 0.009 * k, 0.014), (s * (0.036 - i * 0.006) * k, y + (0.014 - i * 0.014) * k, z), 'Chrome', 0.002, (0, 0, s * 0.30), 1)


FACE_Y = {'square': 0.685, 'nineties': 0.645 if DEEP else 0.62, 'lux': 0.70, 'british': 0.62, 'muscle': 0.67, 'bold': 0.68, 'chrome': 0.67, 'slim': 0.565}.get(FACE, 0.67 if S['rough'] else 0.60)
if KIND == 'encina':
    # Calandra de chapa con lamas entre los faros, y defensa recta.
    rbox('grille', (0.74, 0.21, 0.03), (0, FACE_Y, 1.975 + FRONT), 'Gap', 0.012)
    for i in range(6):
        rbox('slat', (0.72, 0.010, 0.03), (0, FACE_Y - 0.08 + i * 0.032, 1.988 + FRONT), 'Trim', 0.003, seg=1)
    emblem(1, FACE_Y + 0.005, 1.5)
    for s in (-1, 1):
        rbox('horn', (0.07, 0.16, 0.05), (s * 0.40, 0.50, 2.03 + FRONT), 'Trim', 0.012)
elif S['rough']:
    # Parrilla vertical, defensa y faros redondos.
    rbox('grille', (0.56, 0.17, 0.03), (0, FACE_Y, 1.985), 'Gap', 0.02)
    for i in range(7):
        rbox('slat', (0.022, 0.15, 0.03), (-0.225 + i * 0.075, FACE_Y, 1.997), 'Paint', 0.006, seg=1)
    tube('guard', [(-0.36, 0.40, 2.07), (-0.36, 0.76, 2.06), (-0.30, 0.82, 2.06), (0.30, 0.82, 2.06), (0.36, 0.76, 2.06), (0.36, 0.40, 2.07)], 0.02, 'Trim', sides=8)
elif FACE == 'modern':
    SHARP = KIND == 'zeta'
    y0, y1 = (0.44, 0.62) if SHARP else (0.50, 0.72)
    wide = 0.43 if SHARP else 0.50
    # Parrilla ancha, abierta hacia los faros, con su trama.
    dip = lambda t: abs(t * 2 - 1)
    patch('grille', 1, -wide, wide, lambda t: y0 + 0.05 * dip(t) ** 3, lambda t: y1 + (0.0 if SHARP else 0.02) * dip(t), 'Gap', 0.006)
    for i in range(6 if SHARP else 5):
        y = lerp(y0 + 0.03, y1 - 0.025, i / (5 if SHARP else 4))
        w = wide * (0.90 if i else 0.80)
        patch('slat', 1, -w, w, flat(y - 0.004), flat(y + 0.004), 'Trim' if SHARP else 'Chrome', 0.013, 14, 1)
    if SHARP:
        for i in range(11):
            x = lerp(-0.36, 0.36, i / 10)
            patch('bar', 1, x - 0.004, x + 0.004, flat(y0 + 0.02), flat(y1 - 0.015), 'Trim', 0.011, 1, 3)
    # Boca de abajo, faldón y defensa inferior.
    patch('mouth', 1, -0.60, 0.60, lambda t: 0.285 + 0.03 * dip(t) ** 2, flat(0.375 if SHARP else 0.40), 'Gap', 0.006)
    patch('skirt', 1, -0.95, 0.95, flat(0.255), lambda t: 0.30 + 0.03 * dip(t) ** 2, 'Trim', 0.02, 24)
    if not SHARP:
        patch('skid', 1, -0.36, 0.36, flat(0.262), flat(0.29), 'Chrome', 0.03, 8, 1)
elif EAST:
    BIG = KIND == 'nami'
    # Lama fina entre los faros, con el escudo, y boca grande en trapecio con su trama.
    y = 0.625 if BIG else 0.71
    patch('grille', 1, -0.44, 0.44, flat(y - 0.012), flat(y + 0.016), 'Gap', 0.006, 20, 2)
    stroke('frame', 1, [(-0.44, y - 0.012), (0.44, y - 0.012)], 0.005, 'Chrome', 0.010)
    emblem(1, y + 0.012, 1.25)
    if BIG:
        low, high = mirrored([(0, 0.285), (0.60, 0.285), (0.66, 0.31)]), mirrored([(0, 0.415), (0.50, 0.415), (0.66, 0.33)])
    else:
        low, high = mirrored([(0, 0.285), (0.60, 0.285), (0.64, 0.32)]), mirrored([(0, 0.575), (0.42, 0.575), (0.64, 0.36)])
    panel('mouth', 1, low, high, 'Gap', 0.004, 36)
    for i in range(3 if BIG else 5):
        yy = (0.315 if BIG else 0.325) + i * (0.036 if BIG else 0.050)
        w = (0.60 if BIG else 0.62) - max(0, yy - 0.34) * 0.9
        stroke('slat', 1, [(-w, yy), (w, yy)], 0.005, 'Trim', 0.010)
    stroke('frame', 1, low + high[::-1], 0.007, 'Trim', 0.010, True)
    patch('skirt', 1, -0.80, 0.80, flat(0.262), flat(0.282), 'Trim', 0.012, 24, 2)
elif FACE == 'hatch' and S['style'] in ('llano', 'ovalo'):
    BIG = False
    if S['style'] == 'llano':
        # Franja fina con el escudo, de faro a faro, y boca ancha abajo con tres lamas.
        patch('grille', 1, -0.43, 0.43, flat(0.638), flat(0.688), 'Gap', 0.005, 24, 2)
        stroke('frame', 1, [(-0.43, 0.640), (0.43, 0.640)], 0.005, 'Chrome', 0.010)
        emblem(1, 0.662, 1.25)
        low, high = mirrored([(0, 0.295), (0.50, 0.295), (0.62, 0.34)]), mirrored([(0, 0.485), (0.46, 0.485), (0.62, 0.40)])
        slats = ((0.335, 0.56), (0.385, 0.57), (0.435, 0.50))
    else:
        # Morro limpio: solo el escudo arriba y una boca baja, redondeada.
        emblem(1, 0.635, 1.5)
        low, high = mirrored([(0, 0.305), (0.34, 0.31), (0.48, 0.35)]), mirrored([(0, 0.455), (0.34, 0.45), (0.48, 0.39)])
        slats = ((0.35, 0.44), (0.40, 0.43))
    panel('mouth', 1, low, high, 'Gap', 0.004, 36)
    for yy, w in slats:
        stroke('slat', 1, [(-w, yy), (w, yy)], 0.005, 'Trim', 0.010)
    stroke('frame', 1, low + high[::-1], 0.006, 'Trim', 0.010, True)
    patch('skirt', 1, -0.80, 0.80, flat(0.262), flat(0.285), 'Trim', 0.012, 24, 2)
elif FACE == 'hatch':
    BIG = KIND == 'hatch' or S['style'] == 'ancho'
    # Parrilla de seis lados con rejilla de rombos y marco.
    if BIG:
        low, high = mirrored([(0, 0.505), (0.25, 0.505), (0.40, 0.635), (0.402, 0.64)]), mirrored([(0, 0.688), (0.36, 0.688), (0.402, 0.655)])
    else:
        low, high = mirrored([(0, 0.545), (0.31, 0.545), (0.43, 0.625), (0.432, 0.63)]), mirrored([(0, 0.695), (0.40, 0.695), (0.432, 0.65)])
    panel('grille', 1, low, high, 'Gap', 0.004, 40)
    mesh_in(low, high, 0.052, 0.62)
    stroke('frame', 1, low + high[::-1], 0.008 if BIG else 0.005, 'Chrome' if BIG else 'Trim', 0.010, True)
    emblem(1, 0.60 if BIG else 0.622, 1.15)
    # Boca de abajo y labio.
    if BIG:
        low, high = mirrored([(0, 0.29), (0.52, 0.29)]), mirrored([(0, 0.385), (0.42, 0.385), (0.52, 0.36)])
        panel('mouth', 1, low, high, 'Gap', 0.005)
        for y in (0.315, 0.345):
            stroke('slat', 1, [(-0.48, y), (0.48, y)], 0.006, 'Trim', 0.010)
    else:
        low, high = mirrored([(0, 0.29), (0.48, 0.29), (0.585, 0.35)]), mirrored([(0, 0.475), (0.50, 0.475), (0.585, 0.37)])
        panel('mouth', 1, low, high, 'Gap', 0.004, 32)
        mesh_in(low, high, 0.056, 0.62)
    patch('skirt', 1, -0.80, 0.80, flat(0.262), flat(0.285), 'Trim', 0.012, 24, 2)
elif FLEET:
    # Boca ancha entre los faros y defensa de plástico que sube por el centro, donde va la matrícula.
    BIG = DEEP and S['lift'] > 0
    y0 = 0.615 if BIG else 0.575
    low, high = mirrored([(0, y0), (0.40, y0), (0.56, y0 + 0.05)]), mirrored([(0, y0 + 0.125), (0.44, y0 + 0.125), (0.56, y0 + 0.09)])
    panel('grille', 1, low, high, 'Gap', 0.005, 36)
    for i in range(3):
        yy = y0 + 0.028 + i * 0.034
        w = 0.42 if i < 2 else 0.46
        stroke('slat', 1, [(-w, yy), (w, yy)], 0.006, 'Trim', 0.010)
    stroke('frame', 1, low + high[::-1], 0.006, 'Trim', 0.010, True)
    emblem(1, y0 + 0.066, 1.6)
    skirt = mirrored([(0, 0.55 if BIG else 0.515), (0.50, 0.55 if BIG else 0.515), (0.66, 0.50), (1.12, 0.52)])
    panel('skirt', 1, mirrored([(0, 0.29), (1.12, 0.29)]), skirt, 'Trim', 0.022, 44, 5)
    patch('mouth', 1, -0.46, 0.46, flat(0.315), flat(0.365), 'Gap', 0.028, 20, 1)
elif FACE == 'square':
    # Banda negra de lado a lado con lamas; los faros van en sus puntas.
    patch('grille', 1, -0.78, 0.78, flat(FACE_Y - 0.075), flat(FACE_Y + 0.075), 'Gap', 0.006, 30)
    for i in range(5):
        y = FACE_Y - 0.052 + i * 0.026
        patch('slat', 1, -0.40, 0.40, flat(y - 0.005), flat(y + 0.005), 'Trim', 0.013, 12, 1)
    emblem(1, FACE_Y, 1.15)
elif FACE == 'nineties':
    # Boca estrecha entre los faros y toma de aire en el parachoques.
    patch('grille', 1, -0.36, 0.36, flat(FACE_Y - 0.03), flat(FACE_Y + 0.042), 'Gap', 0.006, 16)
    for y in (FACE_Y - 0.008, FACE_Y + 0.016):
        patch('slat', 1, -0.34, 0.34, flat(y - 0.004), flat(y + 0.004), 'Trim', 0.012, 12, 1)
    emblem(1, FACE_Y + 0.012, 1.2)
elif FACE == 'sedan':
    rbox('grille', (0.50, 0.12, 0.03), (0, FACE_Y, 1.985), 'Gap', 0.03)
    tube('frame', [(-0.25, 0.54, 2.0), (-0.27, 0.60, 2.0), (-0.25, 0.66, 2.0), (0.25, 0.66, 2.0), (0.27, 0.60, 2.0), (0.25, 0.54, 2.0)], 0.009, 'Chrome', True)
    for i in range(4):
        rbox('slat', (0.48, 0.007, 0.03), (0, 0.567 + i * 0.022, 1.995), 'Chrome', 0.002, seg=1)
    rbox('badge', (0.075, 0.05, 0.02), (0, 0.60, 2.012), 'Chrome', 0.02)
elif FACE == 'slim':
    # Boca ancha y baja, con el labio inferior.
    rbox('grille', (0.92, 0.11, 0.04), (0, 0.415, 2.045 + FRONT), 'Gap', 0.03)
    for i in range(3):
        rbox('slat', (0.88, 0.006, 0.02), (0, 0.385 + i * 0.03, 2.062 + FRONT), 'Trim', 0.002, seg=1)
    rbox('splitter', (1.02, 0.025, 0.20), (0, 0.285, 1.95 + FRONT), 'Trim', 0.01)
    rbox('badge', (0.07, 0.03, 0.02), (0, 0.60, 2.0 + FRONT), 'Chrome', 0.012)
    if S['wing']:
        for s in (-1, 1):
            rbox('scoop', (0.24, 0.13, 0.05), (s * 0.50, 0.42, 2.0 + FRONT), 'Gap', 0.03, (0, s * 0.3, s * 0.25), 3)
elif FACE == 'lux':
    # Parrilla de columnas cromadas, alta y recta, con remate.
    rbox('grille', (0.56, 0.32, 0.05), (0, FACE_Y, 1.99 + FRONT), 'Gap', 0.015)
    for i in range(13):
        rbox('column', (0.013, 0.30, 0.03), (-0.246 + i * 0.041, FACE_Y, 2.012 + FRONT), 'Chrome', 0.005, seg=1)
    tube('frame', [(-0.29, 0.54, 2.01 + FRONT), (-0.29, 0.87, 2.01 + FRONT), (0.29, 0.87, 2.01 + FRONT), (0.29, 0.54, 2.01 + FRONT)], 0.018, 'Chrome', True)
    rbox('crown', (0.62, 0.035, 0.09), (0, 0.885, 1.985 + FRONT), 'Chrome', 0.014)
    if not S['rails']:
        # Aguja del capó.
        tube('needle', [(0, 0.90, 1.99 + FRONT), (0, 0.985, 1.96 + FRONT)], 0.008, 'Chrome', sides=8)
        for s in (-1, 1):
            rbox('blade', (0.012, 0.05, 0.07), (s * 0.018, 0.975, 1.93 + FRONT), 'Chrome', 0.004, (0.5, 0, s * 0.4), 1)
    for y in (0.36,):
        rbox('chin', (1.06, 0.018, 0.03), (0, y, 2.035 + FRONT), 'Chrome', 0.006)
elif FACE == 'british':
    # Parrilla ancha de bordes redondos con marco grueso.
    rbox('grille', (0.66, 0.15, 0.04), (0, FACE_Y - 0.02, 1.985 + FRONT), 'Gap', 0.06, (0, 0, 0), 4)
    tube('frame', [(-0.24, 0.52, 2.0 + FRONT), (-0.335, 0.60, 2.0 + FRONT), (-0.29, 0.68, 1.995 + FRONT), (0.29, 0.68, 1.995 + FRONT), (0.335, 0.60, 2.0 + FRONT), (0.24, 0.52, 2.0 + FRONT)], 0.013, 'Chrome', True)
    for i in range(4):
        rbox('slat', (0.58, 0.008, 0.02), (0, 0.555 + i * 0.03, 2.004 + FRONT), 'Chrome', 0.002, seg=1)
    if MAKE == 'ciguena':
        emblem(1, FACE_Y + 0.13, 1.3)
elif FACE == 'muscle':
    rbox('grille', (1.40, 0.20, 0.04), (0, FACE_Y, 1.985 + FRONT), 'Gap', 0.015)
    for i in range(5):
        rbox('slat', (0.92, 0.007, 0.02), (0, FACE_Y - 0.066 + i * 0.033, 2.004 + FRONT), 'Trim', 0.002, seg=1)
    for y in (-0.105, 0.105):
        rbox('trim', (1.42, 0.014, 0.04), (0, FACE_Y + y, 1.992 + FRONT), 'Chrome', 0.005, seg=1)
    # Toma de aire del capó.
    rbox('hood-scoop', (0.40, 0.06, 0.50), (0, 0.925, 1.55), 'Paint', 0.028, (0.03, 0, 0), 4)
    rbox('hood-mouth', (0.34, 0.035, 0.02), (0, 0.918, 1.80), 'Gap', 0.008)
elif FACE == 'bare':
    # Motor detrás: ni parrilla ni boca, solo una moldura.
    if S['sport']:
        rbox('grille', (0.80, 0.075, 0.04), (0, 0.36, 2.03 + FRONT), 'Gap', 0.03)
    else:
        rbox('blade', (0.05, 0.03, 0.02), (0, curve(TOP, 1.90) - 0.05, 1.955 + FRONT), 'Chrome', 0.01)
elif FACE == 'bold':
    # Parrilla alta con marco.
    rbox('grille', (0.60, 0.21, 0.03), (0, FACE_Y, 1.985 + FRONT), 'Gap', 0.04)
    tube('frame', [(-0.26, 0.57, 2.0 + FRONT), (-0.31, 0.68, 2.0 + FRONT), (-0.28, 0.79, 1.995 + FRONT), (0.28, 0.79, 1.995 + FRONT), (0.31, 0.68, 2.0 + FRONT), (0.26, 0.57, 2.0 + FRONT)], 0.011, 'Chrome' if KIND == 'suv' else 'Trim', True)
    for i in range(3 if KIND == 'pickup' else 6):
        n = 3 if KIND == 'pickup' else 6
        rbox('slat', (0.56, 0.026 if n == 3 else 0.007, 0.03), (0, FACE_Y - 0.075 + i * 0.15 / (n - 1), 1.996 + FRONT), 'Trim' if n == 3 else 'Chrome', 0.003, seg=1)
    rbox('badge', (0.08, 0.055, 0.02), (0, FACE_Y, 2.014 + FRONT), 'Chrome', 0.02)
    rbox('skid', (0.62, 0.05, 0.05), (0, 0.315, 1.985 + FRONT), 'Chrome', 0.015)
elif FACE == 'round':
    # Morro liso con una boca pequeña.
    rbox('grille', (0.42, 0.05, 0.03), (0, 0.55, 1.99 + FRONT), 'Gap', 0.02)
    if MAKE == 'ciguena':
        emblem(1, 0.68, 2.6)
    else:
        rbox('badge', (0.09, 0.06, 0.02), (0, 0.635, 1.995 + FRONT), 'Chrome', 0.028)
elif FACE == 'chrome':
    rbox('grille', (1.18, 0.17, 0.03), (0, FACE_Y, 1.982 + FRONT), 'Gap', 0.012)
    for i in range(6):
        rbox('slat', (0.62, 0.006, 0.02), (0, FACE_Y - 0.065 + i * 0.026, 1.998 + FRONT), 'Chrome', 0.002, seg=1)
    for y in (-0.088, 0.088):
        rbox('trim', (1.20, 0.012, 0.03), (0, FACE_Y + y, 1.99 + FRONT), 'Chrome', 0.004, seg=1)
else:
    rbox('grille', (0.66, 0.085, 0.03), (0, 0.60, 1.985), 'Gap', 0.02)
    for i in range(3):
        rbox('slat', (0.62, 0.008, 0.03), (0, 0.575 + i * 0.024, 1.995), 'Trim', 0.003, seg=1)
    rbox('badge', (0.075, 0.05, 0.02), (0, 0.60, 2.008), 'Chrome', 0.02)
ROUND = FACE in ('round', 'chrome') or S['lamp'] is not None
if FACE not in ('slim', 'chrome', 'bare', 'muscle', 'modern', 'hatch', 'square', 'van'):
    rbox('intake', (0.9, 0.05, 0.03), (0, 0.325, 1.955 + FRONT), 'Gap', 0.015)
def joined(parts):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    return parts[0]


for s in (-1, 1) if FACE == 'hatch' else ():
    side = lambda pts: [(s * a, y) for a, y in pts]
    # Faro en cuña sobre fondo negro: luz de día en ángulo y dos módulos.
    if S['style'] == 'ovalo':
        # Casi redondo, con la luz de día en anillo.
        oval = lambda rx, ry: [(0.70 + math.cos(a) * rx * (1 + 0.12 * math.sin(a)), 0.625 + math.sin(a) * ry) for a in [i / 20 * math.tau for i in range(20)]]
        low, high = [(0.565, 0.60), (0.63, 0.548), (0.77, 0.548), (0.835, 0.60)], [(0.565, 0.65), (0.63, 0.702), (0.77, 0.702), (0.835, 0.65)]
        day = oval(0.108, 0.064)
        spots = ((0.70, 0.592, 0.658),)
    elif S['style'] == 'llano':
        low, high = [(0.44, 0.630), (0.74, 0.622), (1.0, 0.690)], [(0.44, 0.692), (0.74, 0.738), (1.0, 0.782)]
        day = [(0.46, 0.642), (0.74, 0.634), (0.97, 0.698), (0.97, 0.704), (0.74, 0.641), (0.46, 0.648)]
        spots = ((0.545, 0.660, 0.686), (0.66, 0.656, 0.700), (0.775, 0.660, 0.716))
    elif EAST:
        y = 0.60 if BIG else 0.685
        low = [(0.43, y + 0.008), (0.72, y + (0.0 if BIG else -0.03)), (1.04, y + 0.075)]
        high = [(0.43, y + 0.045), (0.72, y + 0.072), (1.04, y + 0.125)]
        day = [(0.45, y + 0.036), (0.72, y + 0.058), (1.0, y + 0.112), (0.80, y + 0.045)]
        spots = ((0.55, y + 0.006, y + 0.032), (0.66, y, y + 0.036))
    elif BIG:
        low, high = [(0.425, 0.615), (0.72, 0.628), (1.0, 0.725)], [(0.425, 0.672), (0.72, 0.715), (1.0, 0.768)]
        day = [(0.45, 0.632), (0.70, 0.640), (0.955, 0.735), (0.70, 0.705), (0.60, 0.688)]
        spots = ((0.56, 0.645, 0.675), (0.67, 0.65, 0.688))
    else:
        low, high = [(0.45, 0.632), (0.74, 0.622), (1.0, 0.712)], [(0.45, 0.684), (0.74, 0.728), (1.0, 0.782)]
        day = [(0.47, 0.672), (0.74, 0.713), (0.965, 0.762), (0.78, 0.660)]
        spots = ((0.57, 0.642, 0.672), (0.68, 0.645, 0.682))
    panel('lamp-bed', 1, side(low), side(high), 'Gap', 0.006, 20)
    bits = [stroke('lamp', 1, side(day), 0.0085, 'Headlight', 0.012)]
    bits += [patch('spot', 1, s * (x - 0.035), s * (x + 0.035), flat(y0), flat(y1), 'Headlight', 0.011, 4, 2) for x, y0, y1 in spots]
    lamp = joined(bits)
    if S['style']  in ('llano', 'ovalo'):
        x, up = (0.80, 0.0) if S['style'] == 'llano' else (0.72, 0.0)
        panel('pocket', 1, side([(x - 0.09, 0.33), (x + 0.09, 0.35)]), side([(x - 0.09, 0.42), (x + 0.09, 0.45)]), 'Gap', 0.005, 8)
        patch('fog', 1, s * (x - 0.05), s * (x + 0.05), flat(0.365), flat(0.405), 'Headlight', 0.012, 4, 1)
        if S['style'] == 'llano':
            patch('indicator', 1, s * 0.85, s * 0.97, ramp(0.700, 0.728), ramp(0.722, 0.756), 'Indicator', 0.012, 4, 1)
        else:
            patch('indicator', 1, s * 0.87, s * 0.96, flat(0.60), flat(0.625), 'Indicator', 0.012, 4, 1)
    elif EAST:
        # Rasgo negro en la esquina, con su antiniebla.
        panel('pocket', 1, side([(0.72, 0.30), (0.86, 0.32), (0.92, 0.42)]), side([(0.72, 0.42), (0.86, 0.50), (0.92, 0.46)]), 'Gap', 0.005, 10)
        patch('fog', 1, s * 0.75, s * 0.84, flat(0.36), flat(0.395), 'Headlight', 0.012, 4, 1)
        patch('indicator', 1, s * 0.82, s * 0.98, ramp(y + 0.012, y + 0.052), ramp(y + 0.022, y + 0.062), 'Indicator', 0.013, 4, 1)
    elif BIG:
        # Toma lateral con aleta clara y antiniebla.
        panel('pocket', 1, side([(0.57, 0.345), (0.88, 0.32), (0.93, 0.36)]), side([(0.57, 0.40), (0.84, 0.47), (0.93, 0.40)]), 'Gap', 0.005, 14)
        stroke('blade', 1, side([(0.56, 0.352), (0.66, 0.318), (0.88, 0.318), (0.935, 0.375), (0.85, 0.475)]), 0.013, 'Rim', 0.012)
        patch('fog', 1, s * 0.66, s * 0.81, flat(0.405), ramp(0.42, 0.438), 'Headlight', 0.012, 6, 1)
        patch('indicator', 1, s * 0.76, s * 0.90, ramp(0.655, 0.700), ramp(0.664, 0.709), 'Indicator', 0.012, 4, 1)
    else:
        panel('pocket', 1, side([(0.66, 0.565), (0.80, 0.39), (0.88, 0.37)]), side([(0.66, 0.60), (0.85, 0.60), (0.88, 0.40)]), 'Gap', 0.005, 14)
        stroke('blade', 1, side([(0.67, 0.565), (0.80, 0.385), (0.88, 0.365)]), 0.007, 'Trim', 0.012)
        patch('indicator', 1, s * 0.80, s * 0.92, ramp(0.664, 0.70), ramp(0.673, 0.709), 'Indicator', 0.012, 4, 1)
    # Pilotos en cuña; en el grande, unidos por un hilo de luz de lado a lado.
    y = 0.765
    low, high = [(0.40 if BIG else 0.46, y + 0.02), (0.70, y - 0.01), (1.0, y + 0.005)], [(0.40 if BIG else 0.46, y + 0.045), (0.70, y + 0.066), (1.0, y + 0.085)]
    if EAST and not BIG:
        # En el Sora caen por la esquina.
        low, high = [(0.46, y + 0.02), (0.68, y - 0.10), (0.96, y - 0.13)], [(0.46, y + 0.045), (0.68, y + 0.06), (0.96, y + 0.085)]
    if S['style'] == 'llano':
        # Piloto alto que dobla la esquina.
        low, high = [(0.56, y - 0.12), (0.72, y - 0.13), (0.96, y - 0.08)], [(0.56, y + 0.045), (0.72, y + 0.065), (0.96, y + 0.075)]
    elif S['style'] == 'ovalo':
        low, high = [(0.58, y - 0.13), (0.66, y - 0.16), (0.78, y - 0.12)], [(0.58, y + 0.03), (0.68, y + 0.06), (0.78, y + 0.02)]
    panel('tail-bed', -1, side([(a, b - 0.008) for a, b in low]), side([(a, b + 0.008) for a, b in high]), 'Gap', 0.005, 16)
    bits = [panel('tail', -1, side(low), side(high), 'TailLight', 0.012, 16, 3)]
    if BIG:
        bits.append(patch('thread', -1, 0, s * 0.41, flat(y + 0.022), flat(y + 0.040), 'TailLight', 0.010, 8, 1))
    tail = joined(bits)
    if S['style'] != 'ovalo':
        stroke('claw', -1, side([(0.52 if S['style'] != 'llano' else 0.57, y + 0.034), (0.72, y + 0.026), (0.94, y + 0.044)]), 0.005, 'Gap', 0.015)
    patch('tail-ind', -1, s * (0.74 if S['style'] != 'ovalo' else 0.61), s * (0.90 if S['style'] != 'ovalo' else 0.75), flat(y - 0.004), flat(y + 0.012), 'Indicator', 0.016, 5, 1)
    lamp.name, tail.name = 'LampF' + 'RL'[s > 0], 'LampR' + 'RL'[s > 0]
    SEPARATE += [lamp, tail]
    patch('reflector', -1, s * 0.60, s * 0.78, flat(0.40), flat(0.42), 'TailLight', 0.026, 4, 1)
for s in (-1, 1) if FLEET else ():
    side = lambda pts: [(s * a, y) for a, y in pts]
    # Faro alto que trepa por la aleta, con la luz de día en el borde de abajo; piloto en columna junto a los portones.
    y = 0.70 if BIG else 0.655
    low, high = [(0.585, y), (0.80, y + 0.01), (1.06, y + 0.10)], [(0.585, y + 0.065), (0.80, y + 0.125), (1.06, y + 0.175)]
    panel('lamp-bed', 1, side([(a, b - 0.010) for a, b in low]), side([(a, b + 0.010) for a, b in high]), 'Gap', 0.005, 20)
    bits = [stroke('lamp', 1, side([(0.60, y + 0.012), (0.80, y + 0.022), (1.035, y + 0.108)]), 0.010, 'Headlight', 0.012)]
    bits += [patch('spot', 1, s * (x - r0), s * (x + r0), flat(a), flat(b), 'Headlight', 0.013, 4, 2) for x, r0, a, b in ((0.665, 0.050, y + 0.032, y + 0.070), (0.800, 0.055, y + 0.044, y + 0.106))]
    lamp = joined(bits)
    patch('indicator', 1, s * 0.885, s * 1.0, ramp(y + 0.062, y + 0.108), ramp(y + 0.112, y + 0.146), 'Indicator', 0.012, 6, 1)
    patch('fog', 1, s * 0.66, s * 0.78, flat(0.375), flat(0.425), 'Headlight', 0.030, 4, 1)
    tops = BELT - 0.09
    patch('tail-bed', -1, s * 0.668, s * 0.792, flat(0.535), flat(tops + 0.012), 'Gap', 0.005, 6)
    tail = patch('tail', -1, s * 0.68, s * 0.78, flat(0.547), flat(tops), 'TailLight', 0.014, 6)
    patch('tail-ind', -1, s * 0.68, s * 0.78, flat(0.66), flat(0.73), 'Indicator', 0.019, 6, 1)
    patch('tail-rev', -1, s * 0.68, s * 0.78, flat(0.59), flat(0.645), 'Plate', 0.019, 6, 1)
    lamp.name, tail.name = 'LampF' + 'RL'[s > 0], 'LampR' + 'RL'[s > 0]
    SEPARATE += [lamp, tail]
    patch('reflector', -1, s * 0.60, s * 0.74, flat(0.40), flat(0.43), 'TailLight', 0.034, 4, 1)
if FLEET:
    patch('rear-skirt', -1, -1.0, 1.0, flat(0.29), flat(0.475), 'Trim', 0.026, 30)
    # Bisagras de los portones y luz de freno alta.
    for s in (-1, 1):
        for y in (0.60, BELT - 0.06):
            patch('hinge', -1, s * 0.60, s * 0.665, flat(y - 0.018), flat(y + 0.018), 'Trim', 0.014, 2, 1)
    rbox('third', (0.26, 0.022, 0.03), (0, ROOF - 0.085, S['back'][1] - 0.012), 'TailLight', 0.006)
    bits = set(bpy.context.scene.objects)
    emblem(-1, BELT - 0.12, 1.3)
    for o in set(bpy.context.scene.objects) - bits:
        o.location.x += 0.32
for s in (-1, 1) if PLAIN else ():
    # Faros y pilotos rectangulares, pegados a la chapa.
    if FACE == 'square':
        lamp = patch('lamp', 1, s * 0.44, s * 0.665, flat(FACE_Y - 0.062), flat(FACE_Y + 0.062), 'Headlight', 0.014, 8)
        patch('indicator', 1, s * 0.685, s * 0.765, flat(FACE_Y - 0.062), flat(FACE_Y + 0.062), 'Indicator', 0.014, 4)
    else:
        patch('lamp-bed', 1, s * 0.375, s * 0.86, flat(FACE_Y - 0.058), ramp(FACE_Y + 0.052, FACE_Y + 0.064), 'Gap', 0.006, 14)
        lamp = patch('lamp', 1, s * 0.39, s * 0.70, flat(FACE_Y - 0.048), ramp(FACE_Y + 0.042, FACE_Y + 0.05), 'Headlight', 0.013, 10)
        patch('indicator', 1, s * 0.715, s * 0.845, flat(FACE_Y - 0.048), ramp(FACE_Y + 0.05, FACE_Y + 0.054), 'Indicator', 0.013, 6)
    if S['cargo']:
        # En vertical, por fuera de los portones.
        inner, outer, low, high = 0.625, 0.765, 0.52, 0.80
    else:
        inner, outer, low, high = 0.40 if FACE == 'nineties' else 0.46, 0.80, 0.70 - S['tail'] / 2, 0.70 + S['tail'] / 2
        if FACE == 'nineties':
            low, high = low + 0.07, high + 0.07
    patch('tail-bed', -1, s * (inner - 0.012), s * (outer + 0.012), flat(low - 0.012), flat(high + 0.012), 'Gap', 0.005, 8)
    tail = patch('tail', -1, s * inner, s * outer, flat(low), flat(high), 'TailLight', 0.013, 8)
    if S['cargo']:
        patch('tail-ind', -1, s * inner, s * outer, flat(low + 0.17), flat(low + 0.23), 'Indicator', 0.017, 4, 1)
    else:
        patch('tail-ind', -1, s * (outer - 0.085), s * outer, flat(low), flat(high), 'Indicator', 0.017, 4, 2)
        patch('tail-rev', -1, s * inner, s * (inner + 0.07), flat(low), flat(high), 'Plate', 0.017, 3, 2)
    lamp.name, tail.name = 'LampF' + 'RL'[s > 0], 'LampR' + 'RL'[s > 0]
    SEPARATE += [lamp, tail]
if FACE == 'hatch':
    emblem(-1, 0.80 if not EAST else 0.855, 1.2)
elif PLAIN:
    # En las furgonetas va en la hoja izquierda, que la derecha lleva la matrícula.
    bits = set(bpy.context.scene.objects)
    emblem(-1, 0.80, 1.1)
    if S['cargo']:
        for o in set(bpy.context.scene.objects) - bits:
            o.location.x += 0.30
for s in (-1, 1) if FACE == 'modern' else ():
    # Faro fino que envuelve la aleta, con la luz de día en colmillo; detrás, banda negra con garras rojas.
    top, tall = (0.592, 0.055) if SHARP else (0.672, 0.062)
    patch('lamp-bed', 1, s * (wide - 0.01), s * 1.00, lambda t: top - 0.012 + 0.03 * t, lambda t: top + tall + 0.012 + 0.035 * t, 'Gap', 0.007)
    lamp = patch('lamp', 1, s * (wide + 0.02), s * 0.985, lambda t: top + 0.004 + 0.03 * t, lambda t: top + tall + 0.035 * t, 'Headlight', 0.014)
    for t in (0.24, 0.48):
        x = lerp(wide + 0.02, 0.985, t)
        patch('split', 1, s * (x - 0.008), s * (x + 0.008), flat(top + 0.004 + 0.03 * t), flat(top + tall + 0.035 * t), 'Gap', 0.017, 1, 2)
    if SHARP:
        patch('corner', 1, s * 0.50, s * 0.82, ramp(0.40, 0.44), ramp(0.47, 0.58), 'Gap', 0.006, 8)
        patch('indicator', 1, s * 0.56, s * 0.76, ramp(0.442, 0.475), ramp(0.456, 0.50), 'Indicator', 0.012, 6, 1)
    else:
        patch('fang-bed', 1, s * 0.60, s * 0.76, flat(0.42), flat(0.645), 'Gap', 0.006, 4)
        patch('fang', 1, s * 0.665, s * 0.70, flat(0.44), flat(0.63), 'Headlight', 0.014, 2)
        patch('indicator', 1, s * 0.625, s * 0.645, flat(0.45), flat(0.60), 'Indicator', 0.012, 1)
    back = 0.74 if SHARP else 0.755
    if KIND == 'furgon':
        # Pilotos en vertical, junto a los portones.
        tail = patch('tail', -1, s * 0.70, s * 0.84, flat(0.50), flat(0.85), 'TailLight', 0.014, 4)
        patch('tail-ind', -1, s * 0.705, s * 0.835, flat(0.585), flat(0.65), 'Indicator', 0.018, 4, 1)
    else:
        patch('band', -1, 0, s * 0.98, flat(back - 0.012), flat(back + 0.082), 'Gap', 0.006, 14)
        tail = patch('tail', -1, s * 0.47, s * 0.965, flat(back + 0.002), flat(back + 0.068), 'TailLight', 0.013, 10)
        for t in (0.25, 0.5, 0.75):
            x = lerp(0.47, 0.965, t)
            patch('claw', -1, s * (x - 0.012), s * (x + 0.012), flat(back + 0.002), flat(back + 0.068), 'Gap', 0.017, 1, 1)
        patch('tail-ind', -1, s * 0.62, s * 0.80, flat(back - 0.052), flat(back - 0.026), 'Indicator', 0.012, 6, 1)
    lamp.name, tail.name = 'LampF' + 'RL'[s > 0], 'LampR' + 'RL'[s > 0]
    SEPARATE += [lamp, tail]
    patch('reflector', -1, s * 0.58, s * 0.72, flat(0.415), flat(0.44), 'TailLight', 0.026, 4, 1)
    patch('outlet', -1, s * 0.40, s * 0.58, flat(0.29), flat(0.33), 'Chrome', 0.03, 4, 1)
if NOW:
    patch('rear-skirt', -1, -0.98, 0.98, flat(0.275), flat(0.385 if FACE == 'hatch' else 0.46), 'Trim', 0.018, 24)
    if not S['boot'] and not S['bed']:
        # Alerón corto sobre la luna.
        z = S['back'][1]
        rbox('lip', (S['half'][1] * 1.56, 0.03, 0.17), (0, roofline(z, ROOF, 1) - 0.03, z + 0.02), 'Paint', 0.013, (-0.12, 0, 0))
    rbox('shark', (0.045, 0.06, 0.16), (0, roofline(S['back'][1] + 0.34, ROOF, 1) + 0.02, S['back'][1] + 0.34), 'Trim', 0.02, (0.12 if FACE == 'hatch' else 0.35, 0, 0), 3)
for s in (-1, 1) if not (NOW or PLAIN or FLEET) else ():
    lw, lh, lr = {'van': (0.25, 0.165, 0.05), 'offroad': (0.175, 0.175, 0.086)}.get(KIND) or {
        'sedan': (0.32, 0.085, 0.035), 'slim': (0.34, 0.055, 0.025), 'bold': (0.27, 0.10 if KIND == 'suv' else 0.17, 0.03), 'lux': (0.24, 0.13, 0.03), 'round': (0.19, 0.19, 0.094), 'chrome': (0.16, 0.16, 0.079)}.get(FACE, (0.27, 0.12, 0.04))
    lx, ly, lz = 0.49, FACE_Y + 0.012, 1.955 + FRONT
    if S['lamp']:
        lx, ly, lw, inset = S['lamp']
        lh, lz = lw, lz - inset
        # Aleta que envuelve el faro.
        prof = [(1.0, 0.02), (1.16, -0.01), (1.20, -0.10), (1.12, -0.24), (0.8, -0.40)]
        v = [(s * lx + math.cos(i / 24 * math.tau) * r * lw / 2, ly + math.sin(i / 24 * math.tau) * r * lw / 2, lz + z) for r, z in prof for i in range(24)]
        if FACE != 'muscle':
            make('pod', v, [(j * 24 + i, j * 24 + (i + 1) % 24, (j + 1) * 24 + (i + 1) % 24, (j + 1) * 24 + i) for j in range(4) for i in range(24)], 'Paint', 50)
    if not ROUND:
        rbox('lamp-bed', (lw + 0.04, lh + 0.035, 0.10), (s * 0.49, FACE_Y + 0.01, 1.952 + FRONT), 'Trim', lr + 0.01, (0, s * 0.10, 0), 4)
    lamp = rbox('lamp', (lw, lh, 0.10), (s * 0.49, FACE_Y + 0.012, 1.963 + FRONT), 'Headlight', min(lr, 0.049), (0, s * 0.10, 0), 4)
    if ROUND:
        # Faro redondo de verdad: aro y cristal abombado.
        bpy.data.objects.remove(lamp)
        rings = [(1.0, 0.0), (1.0, 0.032), (0.9, 0.045)], [(0.9, 0.035), (0.75, 0.052), (0.4, 0.066), (0.001, 0.07)]
        for name, prof in zip(('ring', 'lamp'), rings):
            v = [(s * lx + math.cos(i / 24 * math.tau) * r * lw / 2, ly + math.sin(i / 24 * math.tau) * r * lw / 2, lz + z) for r, z in prof for i in range(24)]
            f = [(j * 24 + i, j * 24 + (i + 1) % 24, (j + 1) * 24 + (i + 1) % 24, (j + 1) * 24 + i) for j in range(len(prof) - 1) for i in range(24)]
            lamp = make(name, v, f, 'Chrome' if name == 'ring' else 'Headlight', 50)
    if S['lamp']:
        rbox('indicator', (0.10, 0.035, 0.05), (s * 0.55, 0.50, 1.975 + FRONT), 'Indicator', 0.014, (0, s * 0.3, 0), 3)
    else:
        rbox('indicator', (0.05, min(0.11, lh), 0.12), (s * 0.672, FACE_Y + 0.01, 1.90 + FRONT), 'Indicator', 0.02, (0, s * 0.55, 0), 4)
    tall = 0.42 if S['cargo'] else S['tail']
    tail = rbox('tail', (0.24 if S['sport'] else 0.13, tall, 0.12), (s * (0.59 if S['sport'] else 0.645), (0.75 if S['sport'] else 0.70) + S['back_y'], (-1.945 if S['sport'] else -1.925) + REAR), 'TailLight', 0.03, (0, -s * 0.35, 0), 4)
    if KIND in ('encina', 'romera', 'van'):
        # De esquinas llenas: el piloto va pegado a la chapa.
        bpy.data.objects.remove(tail)
        patch('tail-bed', -1, s * 0.628, s * 0.762, flat(0.538), flat(0.782), 'Trim', 0.006, 6)
        tail = patch('tail', -1, s * 0.64, s * 0.75, flat(0.55), flat(0.77), 'TailLight', 0.016, 6)
        patch('tail-ind', -1, s * 0.64, s * 0.75, flat(0.55), flat(0.615), 'Indicator', 0.021, 6, 2)
    else:
        rbox('tail-ind', (0.115, 0.055, 0.125), (s * 0.647, (0.75 if S['sport'] else 0.70) + S['back_y'], -1.929 + REAR), 'Indicator', 0.012, (0, -s * 0.35, 0), 3)
    lamp.name, tail.name = 'LampF' + 'RL'[s > 0], 'LampR' + 'RL'[s > 0]
    SEPARATE += [lamp, tail]
    if FACE not in ('slim', 'chrome', 'bare', 'muscle'):
        rbox('fog', (0.13, 0.05, 0.03), (s * 0.5, 0.425, 2.025 + FRONT), 'Headlight', 0.018, (0, s * 0.12, 0))
PLATE_Z = {'slim': 2.07, 'modern': 2.012, 'hatch': 2.014, 'van': 2.022}.get(FACE, 2.052) + FRONT
rbox('plate-f', (0.46, 0.10, 0.012), (0, 0.425, PLATE_Z), 'Plate', 0.004)
# En las furgonetas, la de atrás va en una sola hoja: la otra se abre sin partirla.
SHIFT = -0.29 if S['cargo'] else 0.0
rbox('plate-r', (0.46, 0.10, 0.012), (SHIFT, 0.63 + S['back_y'], -2.0 + REAR), 'Plate', 0.004)
for z, y in ((PLATE_Z + 0.0075, 0.425), (-2.0075 + REAR, 0.63 + S['back_y'])):
    rbox('plate-eu', (0.04, 0.094, 0.004), (0.205 if z > 0 else SHIFT - 0.205, y, z), 'Indicator', 0.001).data.materials[0] = material('PlateBlue', (0.02, 0.06, 0.35), 0.5)
    # Matrícula inventada, en barras: no imita ninguna real.
    for i, w in enumerate((0.03, 0.022, 0.03, 0.026, 0, 0.028, 0.024, 0.03)):
        if w:
            rbox('char', (w, 0.058, 0.004), (-0.145 + i * 0.044 + (SHIFT if z < 0 else 0), y, z), 'Gap', 0.001, seg=1)
if S['cargo']:
    rbox('hatch-handle', (0.05, 0.13, 0.03), (0.055, 0.80, -1.995 + REAR), 'Trim', 0.012)
elif FACE != 'hatch' and not PLAIN and not FLEET:
    rbox('hatch-handle', (0.32, 0.03, 0.03), (0, 0.765 + S['back_y'], -1.995 + REAR), 'Trim', 0.012)
if S['cargo'] or KIND == 'furgon':
    # Portones traseros.
    tube('seam', [(0, 0.45, -2.0 + REAR), (0, BELT - 0.025, -1.965 + REAR), (0, BELT + 0.045, S['back'][0] - 0.004), (0, S['roof'] - 0.10, S['back'][1] - 0.004)], 0.006, 'Gap', sides=4)
if S['rough']:
    # Rueda de repuesto, baca y aletines.
    spare = [(0.21, 0.0), (0.33, 0.0), (0.36, 0.05), (0.36, 0.15), (0.33, 0.20), (0.21, 0.20), (0.20, 0.15), (0.0005, 0.14)]
    v = [(math.cos(i / 24 * math.tau) * r, 0.80 + math.sin(i / 24 * math.tau) * r, -1.99 + REAR - x) for r, x in spare for i in range(24)]
    f = [(j * 24 + i, j * 24 + (i + 1) % 24, (j + 1) * 24 + (i + 1) % 24, (j + 1) * 24 + i) for j in range(len(spare) - 1) for i in range(24)]
    make('spare', v, f, 'Trim', 40)
    for x in (-0.52, 0.52) if KIND != 'encina' else ():
        tube('rack', [(x, ROOF + 0.02, 0.34), (x, ROOF + 0.075, 0.28), (x, ROOF + 0.075, -1.62), (x, ROOF + 0.02, -1.68)], 0.014, 'Trim')
    for z in (0.10, -0.45, -1.0, -1.5) if KIND != 'encina' else ():
        tube('rack-bar', [(-0.52, ROOF + 0.075, z), (0.52, ROOF + 0.075, z)], 0.011, 'Trim')
if S['rails']:
    for s in (-1, 1):
        x = s * (S['half'][1] - (0.10 if FACE == 'hatch' else 0.05))
        sag = lambda z: roofline(z, ROOF, 1)
        z0, z1 = S['front'][1] - 0.30, S['back'][1] + 0.22
        tube('rail', [(x, sag(z0) - 0.03, z0 + 0.05)] + [(x, sag(lerp(z0, z1, i / 6)) + 0.035, lerp(z0, z1, i / 6)) for i in range(7)] + [(x, sag(z1) - 0.03, z1 - 0.05)], 0.014, 'Chrome' if KIND in ('estate', 'grandtour') else 'Trim')
if S['sport']:
    # Difusor y labio del maletero.
    rbox('diffuser', (0.96, 0.10, 0.06), (0, 0.33, -1.975 + REAR), 'Trim', 0.02)
    for i in range(5):
        rbox('fin', (0.012, 0.09, 0.08), (-0.30 + i * 0.15, 0.32, -1.99 + REAR), 'Gap', 0.003, seg=1)
    if FACE != 'bare':
        rbox('duck', (1.18, 0.022, 0.13), (0, 0.985, -1.90 + REAR), 'Paint', 0.01, (0.22, 0, 0))
    tube('exhaust', [(0.42, 0.27, -1.7 + REAR), (0.42, 0.265, -2.04 + REAR)], 0.036, 'Chrome', sides=12)
if S['wing']:
    for s in (-1, 1):
        tube('wing-post', [(s * 0.42, 0.98, -1.72 + REAR), (s * 0.42, 1.17, -1.86 + REAR)], 0.018, 'Trim', sides=8)
        rbox('end', (0.018, 0.12, 0.30), (s * 0.80, 1.16, -1.86 + REAR), 'Trim', 0.006)
        rbox('side-scoop', (0.05, 0.22, 0.30), (s * 0.815, 0.66, -0.72), 'Gap', 0.02, (0.35, 0, 0), 3)
    rbox('wing', (1.60, 0.028, 0.27), (0, 1.18, -1.86 + REAR), 'Trim', 0.012, (0.14, 0, 0))
    # Tapa del motor con lamas.
    for i in range(5):
        z = -1.18 - i * 0.13
        rbox('louvre', (0.62 - i * 0.03, 0.014, 0.10), (0, lerp(ROOF - 0.03, 0.95, ((-0.72 - z) / 1.23) ** 0.9), z), 'Trim', 0.005, (-0.18, 0, 0), 1)
if KIND == 'muscle':
    # Doble escape.
    tube('exhaust', [(0.42, 0.27, -1.7 + REAR), (0.42, 0.265, -2.02 + REAR)], 0.032, 'Chrome', sides=12)
if S['beacons']:
    # Puente de luces: dos alas azules de lado a lado, con focos blancos en medio.
    MAT['BeaconDark'] = material('BeaconDark', (0.008, 0.028, 0.20), 0.25)
    MEDIC = KIND == 'ambulancia'
    top, bz = ROOF + 0.012, -0.12 if MEDIC else -0.34
    rbox('bar', (1.16, 0.026, 0.27), (0, top + 0.042, bz), 'Trim', 0.01)
    for s in (-1, 1):
        rbox('foot', (0.06, 0.055, 0.14), (s * 0.46, top + 0.012, bz), 'Trim', 0.012)
        side = 'BeaconL' if s > 0 else 'BeaconR'
        # Punta redondeada, módulos por delante y por detrás con su junta, y tapa del mismo azul.
        rbox('beacon', (0.13, 0.084, 0.25), (s * 0.525, top + 0.092, bz), side, 0.036, seg=3)
        for i in range(4):
            for f in (-1, 1):
                rbox('module', (0.092, 0.07, 0.115), (s * (0.415 - i * 0.097), top + 0.088, bz + f * 0.063), side, 0.01, seg=2)
        rbox('bar-top', (0.40, 0.016, 0.20), (s * 0.27, top + 0.126, bz), 'BeaconDark', 0.007)
        # Destellos en la parrilla, en los retrovisores y en la luna trasera.
        rbox('strobe', (0.13, 0.024, 0.02), (s * 0.25 if FLEET else s * 0.17, y0 + 0.10 if FLEET else y1 - 0.045, S['nose'] + 0.018), side, 0.006, seg=1)
        rbox('mirror-strobe', (0.075, 0.018, 0.012), (s * (0.965 if FLEET else 0.915), BELT + 0.12 if FLEET else 0.955, S['front'][0] - S['quarter'] - 0.026 if FLEET else 0.648), side, 0.004, (0, s * 0.15, 0), 1)
        rbox('rear-strobe', (0.15, 0.03, 0.02), (s * 0.36, ROOF - 0.105, S['back'][1] - 0.02), side, 0.006, seg=1)
        # Foco de búsqueda junto al montante.
        if s > 0 and not FLEET:
            tube('spot-arm', [(0.735, 1.02, 0.63), (0.80, 1.06, 0.66)], 0.012, 'Trim', sides=6)
            tube('spot', [(0.815, 1.07, 0.62), (0.815, 1.075, 0.72)], 0.042, 'Trim', sides=12)
            tube('spot-lens', [(0.815, 1.075, 0.718), (0.815, 1.075, 0.727)], 0.036, 'Headlight', sides=12)
    rbox('alley', (0.12, 0.05, 0.02), (0, top + 0.088, bz + 0.112), 'Headlight', 0.006, seg=1)
    rbox('siren', (0.13, 0.07, 0.20), (0, top + 0.090, bz - 0.005), 'Trim', 0.014)
    # Antenas de la emisora.
    tube('whip', [(0.0, ROOF + 0.01, -1.30), (0.0, ROOF + 0.42, -1.44)], 0.005, 'Trim', sides=4)
if KIND == 'ambulancia':
    MAT['Frost'] = material('Frost', (0.55, 0.62, 0.64), 0.35)
    height = ROOF - 0.055 - BELT
    # Los costados van ciegos; solo hay dos lunas esmeriladas, pequeñas, en los portones.
    for s in (-1, 1):
        z = lambda v: lerp(S['back'][0], S['back'][1], v ** 1.3) - 0.012
        for name, x0, x1, v0, v1, off, mat in (('frame', 0.16, 0.56, 0.20, 0.50, 0, 'Gap'), ('frost', 0.18, 0.54, 0.22, 0.48, 0.006, 'Frost')):
            make(name, [(s * x0, BELT + height * v0, z(v0) - off), (s * x1, BELT + height * v0, z(v0) - off), (s * x1, BELT + height * v1, z(v1) - off), (s * x0, BELT + height * v1, z(v1) - off)], [(0, 1, 2, 3)], mat, 30)
        # Luces azules en las esquinas de atrás, focos de trabajo y pilotos naranjas a lo largo del techo.
        rbox('corner-beacon', (0.20, 0.10, 0.16), (s * 0.50, ROOF + 0.045, S['back'][1] + 0.18), 'BeaconL' if s > 0 else 'BeaconR', 0.035, seg=3)
        for z1, lens in ((-0.06, 'Headlight'), (-1.30, 'Indicator'), (-2.55, 'Indicator')):
            rbox('flood', (0.05, 0.15, 0.19), (s * (half_at(0.88) + 0.010), BELT + height * 0.86, z1), 'Paint', 0.018)
            rbox('flood-lens', (0.012, 0.10, 0.14), (s * (half_at(0.88) + 0.036), BELT + height * 0.86, z1), lens, 0.006, seg=1)
        for z1 in (0.62, -0.10, -1.25, -2.55):
            rbox('marker', (0.02, 0.028, 0.07), (s * (side_x(max(z1, -2.4), BELT - 0.05) + 0.004), BELT - 0.035, z1), 'Indicator', 0.006, seg=1)
    # Equipo de aire acondicionado y claraboya.
    rbox('cooler', (0.92, 0.15, 0.74), (0, ROOF + 0.055, -0.80), 'Paint', 0.045, seg=4)
    rbox('cooler-grille', (0.70, 0.06, 0.012), (0, ROOF + 0.065, -0.428), 'Gap', 0.004, seg=1)
    rbox('hatch', (0.55, 0.05, 0.45), (0, ROOF + 0.015, -1.90), 'Trim', 0.02)
    # Mampara con reja, emisora, portátil y defensa entre los asientos.
    rbox('screen-bar', (1.18, 0.03, 0.03), (0, 1.02, -0.62), 'Trim', 0.01)
    rbox('screen-top', (1.10, 0.03, 0.03), (0, min(1.36, ROOF - 0.10), -0.66), 'Trim', 0.01)
    for i in range(9):
        x = -0.52 + i * 0.13
        tube('screen-post', [(x, 0.70, -0.60), (x, min(1.36, ROOF - 0.10), -0.66)], 0.006, 'Trim', sides=4)
    rbox('radio-set', (0.17, 0.09, 0.10), (0, 0.70, 0.52), 'Trim', 0.012)
    rbox('radio-lit', (0.09, 0.022, 0.004), (0, 0.715, 0.468), 'Dial', 0.002, seg=1)
    tube('mic-cord', [(0.05, 0.68, 0.47), (0.07, 0.56, 0.42), (0.03, 0.52, 0.38)], 0.005, 'Trim', sides=4)
    tube('laptop-arm', [(-0.10, 0.40, 0.42), (-0.12, 0.74, 0.40)], 0.014, 'Trim', sides=6)
    rbox('laptop', (0.30, 0.018, 0.21), (-0.14, 0.76, 0.36), 'Trim', 0.006, (0, 0.35, 0))
    rbox('laptop-lid', (0.30, 0.20, 0.012), (-0.10, 0.865, 0.475), 'Trim', 0.006, (-0.25, 0.35, 0))
    rbox('laptop-screen', (0.26, 0.155, 0.004), (-0.103, 0.866, 0.466), 'Dial', 0.002, (-0.25, 0.35, 0), 1)
    # Reja de la luna trasera, por dentro.
    for i in range(7):
        y = lerp(BELT + 0.08, ROOF - 0.14, i / 6)
        z = lerp(S['back'][0], S['back'][1], ((y - BELT) / (ROOF - 0.055 - BELT)) ** 1.3) + 0.07
        tube('grid', [(-0.50, y, z), (0.50, y, z)], 0.0045, 'Trim', sides=4)
if not NOW:
    tube('exhaust', [(-0.42, 0.27, -1.7 + REAR), (-0.42, 0.265, -2.02 + REAR)], 0.026, 'Chrome', sides=12)
# Limpiaparabrisas, capó y portón.
for x in (-0.12, 0.42):
    a, b = Vector((x, 0.925, 0.985 - 0.02)), Vector((x - 0.46, 1.03, 0.862))
    if FLEET:
        v0, v1 = 0.05, 0.20
        a, b = (Vector((x1, BELT + (ROOF - 0.055 - BELT) * v, lerp(*S['front'], v) - 0.12 * (x1 / half_at(v)) ** 2 + 0.016)) for x1, v in ((x + 0.12, v0), (x - 0.44, v1)))
    elif DEEP:
        a, b = Vector((x, 1.015, 1.385)), Vector((x - 0.46, 1.10, 1.315))
    tube('wiper', [tuple(a), tuple(b)], 0.007, 'Trim')
hood = []
for i in range(21):
    t = i / 20 * 2 - 1
    x = t * 0.66
    z = 1.80 + FRONT - 0.10 * abs(t) ** 3
    hood.append((x, z))
def top_y(x, z):
    pts = section(z)
    for (x0, y0), (x1, y1) in reversed(list(zip(pts, pts[1:]))):
        if min(x0, x1) <= abs(x) <= max(x0, x1) and abs(x1 - x0) > 1e-6:
            return lerp(y0, y1, (abs(x) - x0) / (x1 - x0))
    return curve(TOP, z)
HOOD = S['front'][0] - 0.10 if FLEET else 0.92
tube('hood-front', [(x, top_y(x, z) + 0.0005, z) for x, z in hood], 0.0045, 'Gap', sides=4)
for s in (-1, 1):
    tube('hood-side', [(s * lerp(0.66, 0.735, i / 12), top_y(lerp(0.66, 0.735, i / 12), lerp(1.70 + FRONT, HOOD, i / 12)) + 0.0005, lerp(1.70 + FRONT, HOOD, i / 12)) for i in range(13)], 0.0045, 'Gap', sides=4)
if FACE != 'hatch':
    tube('antenna', [(-0.42, ROOF + 0.015, 0.02), (-0.42, ROOF + 0.195, -0.22)], 0.005, 'Trim', sides=4)
if KIND in ('sedan', 'classic', 'limousine', 'plasencia'):
    tube('trunk', [(x, top_y(x, -1.62) + 0.0005, -1.62 + 0.05 * (x / 0.66) ** 2) for x in [-0.66 + i * 0.11 for i in range(13)]], 0.0045, 'Gap', sides=4)

# Todo lo fijo, en una sola malla por material.
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:
    o.select_set(o not in SEPARATE)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
body.name = 'CarBody'


# ------------------------------------------------------------------- ruedas
def lathe(name, profile, mat, seg=28, angle=35):
    v, f = [], []
    for r, x in profile:
        # La llanta crece hacia el flanco del neumático.
        r = r * S['rim'] if r <= 0.215 else r
        r, x = r * RADIUS / 0.31, x * S['tyre']
        for i in range(seg):
            a = i / seg * math.tau
            v.append((x, math.sin(a) * r, math.cos(a) * r))
    for j in range(len(profile) - 1):
        for i in range(seg):
            f.append((j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i))
    return make(name, v, f, mat, angle)


for label, wx, wz in (('FL', 1, 1), ('FR', -1, 1), ('RL', 1, -1), ('RR', -1, -1)):
    parts = [
        lathe('tyre', [(0.205, -0.085), (0.25, -0.098), (0.29, -0.092), (0.306, -0.07), (0.31, -0.03), (0.303, -0.027), (0.303, -0.021),
                       (0.31, -0.018), (0.31, 0.018), (0.303, 0.021), (0.303, 0.027), (0.31, 0.03), (0.306, 0.07), (0.29, 0.092),
                       (0.25, 0.098), (0.205, 0.085), (0.205, -0.085)], 'Tyre'),
        lathe('rim', [(0.212, 0.088), (0.205, 0.092), (0.195, 0.078), (0.185, 0.05), (0.0005, 0.045)], 'Gap'),
        lathe('lip', [(0.214, 0.084), (0.208, 0.096), (0.198, 0.09), (0.188, 0.066)], 'Rim'),
        lathe('hub', [(0.066, 0.05), (0.062, 0.084), (0.05, 0.092), (0.0005, 0.094)], 'Rim'),
        lathe('inner', [(0.2, -0.08), (0.0005, -0.075)], 'Gap'),
    ]
    if not S['spokes']:
        # Llanta de chapa.
        parts.append(lathe('disc', [(0.19, 0.06), (0.15, 0.078), (0.09, 0.066), (0.064, 0.07)], 'Rim'))
        k = RADIUS / 0.31
        for i in range(10):
            a = i / 10 * math.tau
            hole = rbox('hole', (0.012, 0.030 * k, 0.040 * k), (0.0745 * S['tyre'], 0, 0), 'Gap', 0.005, seg=1)
            hole.data.transform(Matrix.Translation((0, 0, 0)))
            for v in hole.data.vertices:
                y, z = v.co.z + 0.150 * k * S['rim'], v.co.y
                v.co.z, v.co.y = y * math.cos(a) - z * math.sin(a), y * math.sin(a) + z * math.cos(a)
            parts.append(hole)
    # Llanta actual: cinco pares de radios que se abren hacia el borde, claros por delante y negros detrás.
    twin = NOW and S['spokes'] == 5
    for i in range(S['spokes'] * (2 if twin else 1)):
        a = (i // 2 / 5 + (0.034 if i % 2 else -0.034)) * math.tau if twin else i / S['spokes'] * math.tau
        k = RADIUS / 0.31 * S['rim']
        spoke = rbox('spoke', (0.024, 0.155 * k, 0.026 if twin or S['spokes'] >= 8 else 0.052), (0.074 * S['tyre'], 0.125 * k, 0), 'Rim', 0.01, seg=1)
        for v in spoke.data.vertices:
            y, z = v.co.z, v.co.y
            v.co.z, v.co.y = y * math.cos(a) - z * math.sin(a), y * math.sin(a) + z * math.cos(a)
        parts.append(spoke)
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    wheel = parts[0]
    wheel.name = f'Wheel{label}'
    if wx < 0:
        for v in wheel.data.vertices:
            v.co.x *= -1
        wheel.data.flip_normals()
    wheel.location = bl((wx * WHEEL_X, RADIUS, wz * WHEEL_Z))

# Más alto sobre las ruedas, si toca.
if LIFT:
    for o in bpy.context.scene.objects:
        if o is steering or o.name == 'Steering':
            o.location.z += LIFT
        elif not o.name.startswith('Wheel'):
            o.data.transform(Matrix.Translation((0, 0, LIFT)))

dust()
save(OUT, PREVIEW, max(1.0, -S['rear'] / 1.99, ROOF / 1.7))
