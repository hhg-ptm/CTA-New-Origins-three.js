import bpy
import math
from pathlib import Path

out = Path.cwd() / 'public' / 'models' / 'shop-awning.glb'
out.parent.mkdir(parents=True, exist_ok=True)

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def material(name, color, roughness=0.82, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1.0)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    return mat

cream = material('Canvas - warm ivory', (0.82, 0.73, 0.55))
ochre = material('Canvas - muted ochre', (0.62, 0.22, 0.09))
wood = material('Painted timber', (0.19, 0.12, 0.08))
letter = material('Old ivory lettering', (0.93, 0.83, 0.62))
metal = material('Aged iron brackets', (0.12, 0.13, 0.12), 0.48, 0.55)

def cube(name, loc, scale, mat, bevel=0.025):
    # La escena del juego usa Y-up y Z como profundidad; Blender usa Z-up y Y
    # como profundidad. Convertir aquí para que el GLB exportado conserve ejes.
    x, height, depth = loc
    width, tall, deep = scale
    # El exportador convierte Blender +Y en glTF -Z; usar -depth para que el
    # frente del toldo (+Z en Three.js) salga hacia la calle, no hacia la casa.
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -depth, height))
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = (width, deep, tall)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new('Soft worn edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 1
        obj.modifiers.new('Weighted corner normals', 'WEIGHTED_NORMAL')
    return obj

# Eight cloth panels make the striped fabric readable from the isometric view.
width = 2.8
panel = width / 8
for i in range(8):
    x = -width / 2 + panel * (i + 0.5)
    canopy = cube(f'Canopy stripe {i + 1}', (x, 2.42, 0.47), (panel + 0.008, 0.12, 0.94), cream if i % 2 == 0 else ochre, 0.012)
    canopy.rotation_euler.x = 0.16
    cube(f'Valance stripe {i + 1}', (x, 2.18, 0.91), (panel + 0.008, 0.38, 0.075), cream if i % 2 == 0 else ochre, 0.015)

# Wall ledger, front rail and simple iron braces.
cube('Wall ledger', (0, 2.48, 0.015), (2.96, 0.16, 0.11), wood)
cube('Front rail', (0, 2.32, 0.91), (2.9, 0.10, 0.10), wood)
for x in (-1.24, 1.24):
    beam = cube('Iron diagonal brace', (x, 2.18, 0.44), (0.055, 0.58, 0.055), metal, 0.012)
    beam.rotation_euler.x = -math.radians(42)
    cube('Iron wall plate', (x, 2.42, -0.035), (0.14, 0.27, 0.07), metal, 0.012)

# Sign fascia with shallow raised lettering.
cube('Shop sign board', (0, 2.99, 0.03), (2.45, 0.43, 0.12), wood, 0.035)
bpy.ops.object.text_add(location=(0, 2.89, 0.101))
txt = bpy.context.object
txt.name = 'Tienda lettering'
txt.data.body = 'TIENDA'
txt.data.align_x = 'CENTER'
txt.data.align_y = 'CENTER'
txt.data.size = 0.25
txt.data.extrude = 0.003
txt.location = (0, -0.101, 2.89)
txt.rotation_euler.x = math.pi / 2
txt.data.materials.append(letter)

bpy.ops.object.select_all(action='SELECT')
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', use_selection=True, export_apply=True)
print(f'Exported {out}')
