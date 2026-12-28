"""Blender -b --factory-startup --python-exit-code 1 -P scripts/pendulum.py"""
import json
import struct
from pathlib import Path
from math import pi, sin, cos, radians

import bpy
import bmesh
from mathutils import Matrix

OUT = Path(__file__).resolve().parents[1] / 'public/models/pendulum.glb'


def verify():
    assert OUT.exists(), '缺少单摆 GLB'
    raw = OUT.read_bytes()
    assert struct.unpack_from('<4sII', raw) == (b'glTF', 2, len(raw))
    length = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20 + length])
    assert sorted(doc['scenes'][doc['scene']]['nodes']) == [0, 1]
    assert len(doc['nodes']) == len(doc['meshes']) == 2
    bounds = []
    calls = 0
    for node in doc['nodes']:
        assert not {'children', 'matrix'} & node.keys()
        assert node.get('rotation', [0, 0, 0, 1]) == [0, 0, 0, 1]
        assert node.get('scale', [1]*3) == [1]*3
        pos = node.get('translation', [0]*3)
        parts = doc['meshes'][node['mesh']]['primitives']
        calls += len(parts)
        for part in parts:
            acc = doc['accessors'][part['attributes']['POSITION']]
            bounds.extend(tuple(round(x+t, 6) for x, t in zip(acc[k], pos)) for k in ('min', 'max'))
        if node['name'] == 'Bob':
            assert pos == [0, -1, 0] and len(parts) == 1
            assert bounds[-2:] == [(-.078, -1.078, -.078), (.078, -.892, .078)]
        else:
            assert node['name'] == 'Frame' and pos == [0]*3
    assert {n['name'] for n in doc['nodes']} == {'Frame', 'Bob'}
    limits = [(min(axis), max(axis)) for axis in zip(*bounds)]
    assert limits[0] == (-.95, .95) and limits[1][0] == -1.72 and calls <= 8
    print('GLB OK:', limits, calls, 'primitives', len(raw), 'bytes')


# 按成品坐标建模，最后统一转入 Blender 的 Z 向上坐标系。
bpy.ops.wm.read_factory_settings(use_empty=True)
materials = []
vertices, faces, surfaces = [], [], []


def finish(name, rgb, metal, rough):
    mat = bpy.data.materials.new(name)
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    materials.append(mat)
    return len(materials) - 1


navy = finish('海军蓝烤漆', (.016, .052, .135), .32, .26)
steel = finish('缎面钢', (.56, .65, .74), .78, .24)
brass = finish('黄铜', (.9, .49, .105), .77, .25)
dark = finish('防滑橡胶与印墨', (.007, .014, .025), .03, .68)
ivory = finish('象牙白珐琅', (.94, .906, .79), .07, .38)
red = finish('朱红标记', (.8, .046, .016), .08, .36)
copper = finish('抛光紫铜', (.94, .31, .116), .76, .2)


def collect(bm, mat, center, rotation=None):
    start = len(vertices)
    bm.verts.index_update()
    transform = Matrix.Translation(center)
    if rotation is not None:
        transform @= rotation
    vertices.extend(tuple(transform @ v.co) for v in bm.verts)
    for f in bm.faces:
        faces.append(tuple(start + v.index for v in f.verts))
        surfaces.append((mat, f.smooth))
    bm.free()


def assemble(name, height):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, -z, y) for x, y, z in vertices], [], faces)
    slots = sorted({m for m, _ in surfaces})
    for m in slots:
        mesh.materials.append(materials[m])
    for poly, (m, smooth) in zip(mesh.polygons, surfaces):
        poly.material_index = slots.index(m)
        poly.use_smooth = smooth
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.location.z = height
    bpy.context.collection.objects.link(obj)
    vertices.clear()
    faces.clear()
    surfaces.clear()


def round_edges(bm, bevel):
    bm.normal_update()
    edges = [e for e in bm.edges if e.calc_face_angle() > .6]
    result = bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=4, affect='EDGES')
    for f in result['faces']:
        f.smooth = True


def box(mat, center, size, bevel=0, angle=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((*size, 1)))
    if bevel:
        round_edges(bm, bevel)
    collect(bm, mat, center, Matrix.Rotation(angle, 4, 'Z'))


def cylinder(mat, center, radius, depth, axis='Y', bevel=0, segments=48):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments,
                          radius1=radius, radius2=radius, depth=depth)
    for f in bm.faces:
        f.smooth = len(f.verts) == 4 and segments > 8
    if bevel:
        round_edges(bm, bevel)
    rotation = {'Y': Matrix.Rotation(-pi/2, 4, 'X'), 'X': Matrix.Rotation(pi/2, 4, 'Y')}
    collect(bm, mat, center, rotation.get(axis))


def label(text, x, y, z, size, mat=dark):
    font = bpy.data.curves.new('刻字', 'FONT')
    font.body = str(text)
    font.align_x = font.align_y = 'CENTER'
    font.size = size
    font.resolution_u = 5
    obj = bpy.data.objects.new('刻字', font)
    bpy.context.collection.objects.link(obj)
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    bm = bmesh.new()
    bm.from_mesh(evaluated.to_mesh())
    collect(bm, mat, (x, y, z))
    evaluated.to_mesh_clear()
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(font)


def screw(x, y, z):
    cylinder(steel, (x, y, z), .013, .008, 'Z', .002, 24)
    cylinder(dark, (x, y, z+.004), .006, .001, 'Z', segments=6)


def stand():
    box(navy, (0, -1.636, 0), (1.9, .096, .59), .028)
    box(brass, (0, -1.591, 0), (1.837, .009, .527), .004)
    box(navy, (0, -1.581, 0), (1.826, .02, .516), .009)
    box(steel, (0, .051, -.14), (1.72, .065, .061), .009)
    box(navy, (0, .051, -.109), (1.65, .027, .004), .001)
    for sign in (-1, 1):
        x = sign*.796
        for z in (-.194, .194):
            cylinder(steel, (x, -1.689, z), .067, .018, bevel=.004)
            cylinder(dark, (x, -1.706, z), .063, .028, bevel=.006)
        cylinder(steel, (x, -.735, -.14), .027, 1.66, bevel=.003)
        for y, r, h, mat in [(-1.559, .088, .026, steel), (-1.51, .052, .084, navy),
                              (-1.47, .045, .018, brass), (.05, .052, .096, navy),
                              (.104, .043, .016, brass)]:
            cylinder(mat, (x, y, -.14), r, h, bevel=.004)
        for y in (-1.514, .05):
            cylinder(brass, (x, y, -.082), .021, .028, 'Z', .003)
            screw(x, y, -.066)
        for dx in (-.067, .067):
            cylinder(dark, (x+dx, -1.544, -.14), .009, .005, segments=6)

    # 标尺与悬点同高起算，背部用两道卡箍固定。
    for y in (-.05, -1.41):
        box(brass, (-.796, y, -.122), (.09, .026, .082), .005)
    box(steel, (-.796, -.73, -.081), (.082, 1.51, .012), .004)
    box(ivory, (-.796, -.73, -.074), (.076, 1.5, .003))
    for cm in range(146):
        width = .031 if cm % 5 == 0 else .014
        if cm % 10 == 0:
            width = .037
            label(cm, -.816, -cm/100, -.071, .023)
        box(dark, (-.758-width/2, -cm/100, -.072), (width, .0018, .001))
    label('cm', -.796, -1.467, -.071, .022)


def arc(mat, inner, outer, back, front):
    bm = bmesh.new()
    previous = None
    for degree in range(-94, 95):
        a = radians(degree)
        ring = [bm.verts.new((r*sin(a), -r*cos(a), z)) for r, z in
                [(inner, back), (outer, back), (outer, front), (inner, front)]]
        if previous is None:
            bm.faces.new(ring)
        else:
            for i in range(4):
                f = bm.faces.new((previous[i-1], previous[i], ring[i], ring[i-1]))
                f.smooth = i % 2 == 0
        previous = ring
    bm.faces.new(previous)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    collect(bm, mat, (0, 0, 0))


def dial():
    for x in (-.356, .356):
        box(brass, (x, .034, -.096), (.049, .097, .04), .006)
        screw(x, .053, -.075)
    arc(brass, .296, .418, -.083, -.067)
    arc(ivory, .302, .412, -.068, -.065)
    for degree in range(-90, 91):
        a = radians(degree)
        length, width = .012, .0018
        if degree % 5 == 0:
            length, width = .023, .003
        if degree % 10 == 0:
            length, width = .036, .004
            label(abs(degree), .34*sin(a), -.34*cos(a), -.064, .04, red if not degree else dark)
        radius = .407-length/2
        box(red if not degree else dark, (radius*sin(a), -radius*cos(a), -.0645),
            (width, length, .0012), angle=a)

    box(brass, (0, .043, -.119), (.124, .103, .127), .012)
    for x in (-.043, .043):
        screw(x, .066, -.054)
    cylinder(steel, (0, .112, -.12), .017, .05)
    cylinder(navy, (0, .143, -.12), .044, .038, bevel=.004)
    for i in range(32):
        a = i*pi/16
        cylinder(navy, (.044*sin(a), .143, -.12+.044*cos(a)), .0034, .03, segments=8)
    cylinder(brass, (0, .163, -.12), .031, .005, bevel=.001)
    cylinder(brass, (0, 0, -.042), .03, .077, 'Z', .004)
    cylinder(steel, (0, 0, -.003), .014, .022, 'Z', .002)
    cylinder(dark, (0, 0, .008), .006, .002, 'Z')


def bob():
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=64, radius=.078)
    for f in bm.faces:
        f.smooth = True
    collect(bm, copper, (0, 0, 0))
    cylinder(copper, (0, .078, 0), .017, .009, bevel=.002)
    cylinder(copper, (0, .084, 0), .009, .009, bevel=.002)
    bpy.ops.mesh.primitive_torus_add(major_segments=48, minor_segments=16,
                                     major_radius=.010, minor_radius=.003)
    torus = bpy.context.object
    bm = bmesh.new()
    bm.from_mesh(torus.data)
    for f in bm.faces:
        f.smooth = True
    collect(bm, copper, (0, .095, 0))
    bpy.data.objects.remove(torus, do_unlink=True)


stand()
dial()
assemble('Frame', 0)
bob()
assemble('Bob', -1)
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', export_yup=True,
                          export_animations=False, export_texcoords=False)
verify()
