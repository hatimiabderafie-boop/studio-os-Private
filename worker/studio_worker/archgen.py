#!/usr/bin/env python3
"""
ARCHGEN - Generateur parametrique d'appartement pour Blender (headless).

Entree : un fichier JSON decrivant les pieces, les ouvertures et les finitions.
Sortie : geometrie 3D + rendus perspective + panorama 360 equirectangulaire
         + un fichier keyframes.json pour l'etape video (Seedance).

Usage :
    python3 build.py unit.json --quality preview
    python3 build.py unit.json --quality final
"""

import bpy
import bmesh
import json
import math
import os
import sys
import argparse
from mathutils import Vector

# --------------------------------------------------------------------------
# UTILITAIRES SCENE
# --------------------------------------------------------------------------

def wipe_scene():
    """Vide completement la scene."""
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.lights,
                 bpy.data.cameras, bpy.data.worlds, bpy.data.images):
        for item in list(coll):
            try:
                coll.remove(item)
            except Exception:
                pass


def add_box(name, center, size):
    """Cree un cube rectangulaire. center et size en metres (x, y, z)."""
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=center)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = (size[0], size[1], size[2])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return ob


def join_objects(objs, name):
    """Fusionne une liste d'objets en un seul."""
    objs = [o for o in objs if o is not None]
    if not objs:
        return None
    if len(objs) == 1:
        objs[0].name = name
        return objs[0]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = name
    return ob


def boolean_difference(target, cutter):
    """Soustrait cutter de target puis supprime cutter."""
    if target is None or cutter is None:
        return target
    mod = target.modifiers.new(name="cut", type='BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.object = cutter
    for solver in ('EXACT', 'MANIFOLD', 'FLOAT'):
        try:
            mod.solver = solver
            break
        except TypeError:
            continue
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter, do_unlink=True)
    return target


# --------------------------------------------------------------------------
# MATERIAUX PROCEDURAUX  (aucun fichier texture requis)
# --------------------------------------------------------------------------

def _new_mat(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    out.location = (600, 0)
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.location = (300, 0)
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return mat, nt, bsdf


def mat_paint(name, rgb, roughness=0.55):
    """Peinture murale mate."""
    mat, nt, bsdf = _new_mat(name)
    bsdf.inputs['Base Color'].default_value = (*rgb, 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    return mat


def mat_tile(name, rgb, grout_rgb=(0.72, 0.70, 0.67),
             tile_w=0.60, tile_h=0.60, gloss=0.12):
    """Carrelage : joints procedduraux + reflet."""
    mat, nt, bsdf = _new_mat(name)

    coord = nt.nodes.new('ShaderNodeTexCoord');      coord.location = (-900, 0)
    mapping = nt.nodes.new('ShaderNodeMapping');     mapping.location = (-700, 0)
    mapping.inputs['Scale'].default_value = (1.0 / tile_w, 1.0 / tile_h, 1.0)

    brick = nt.nodes.new('ShaderNodeTexBrick');      brick.location = (-480, 0)
    brick.offset = 0.0
    brick.offset_frequency = 1
    brick.inputs['Scale'].default_value = 1.0
    brick.inputs['Mortar Size'].default_value = 0.012
    brick.inputs['Mortar Smooth'].default_value = 0.08
    brick.inputs['Bias'].default_value = 0.0
    brick.inputs['Brick Width'].default_value = 1.0
    brick.inputs['Row Height'].default_value = 1.0
    brick.inputs['Color1'].default_value = (*rgb, 1.0)
    brick.inputs['Color2'].default_value = (min(rgb[0] * 1.07, 1.0),
                                            min(rgb[1] * 1.07, 1.0),
                                            min(rgb[2] * 1.07, 1.0), 1.0)
    brick.inputs['Mortar'].default_value = (*grout_rgb, 1.0)

    # legere variation de teinte entre carreaux
    noise = nt.nodes.new('ShaderNodeTexNoise');      noise.location = (-480, -280)
    noise.inputs['Scale'].default_value = 7.0
    noise.inputs['Detail'].default_value = 2.0

    mixc = nt.nodes.new('ShaderNodeMixRGB');         mixc.location = (-240, 0)
    mixc.blend_type = 'OVERLAY'
    mixc.inputs['Fac'].default_value = 0.06

    bump = nt.nodes.new('ShaderNodeBump');           bump.location = (0, -300)
    bump.inputs['Strength'].default_value = 0.22
    bump.inputs['Distance'].default_value = 0.004

    nt.links.new(coord.outputs['Object'], mapping.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], brick.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], noise.inputs['Vector'])
    nt.links.new(brick.outputs['Color'], mixc.inputs['Color1'])
    nt.links.new(noise.outputs['Color'], mixc.inputs['Color2'])
    nt.links.new(mixc.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(brick.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

    bsdf.inputs['Roughness'].default_value = gloss
    return mat


def mat_parquet(name, rgb=(0.42, 0.26, 0.14),
                plank_w=0.14, plank_l=1.10, gloss=0.30):
    """Parquet : lames procedurales, variation de teinte par lame."""
    mat, nt, bsdf = _new_mat(name)

    coord = nt.nodes.new('ShaderNodeTexCoord');      coord.location = (-1000, 0)
    mapping = nt.nodes.new('ShaderNodeMapping');     mapping.location = (-820, 0)
    mapping.inputs['Scale'].default_value = (1.0 / plank_l, 1.0 / plank_w, 1.0)

    brick = nt.nodes.new('ShaderNodeTexBrick');      brick.location = (-600, 0)
    brick.offset = 0.35
    brick.offset_frequency = 2
    brick.inputs['Scale'].default_value = 1.0
    brick.inputs['Mortar Size'].default_value = 0.004
    brick.inputs['Brick Width'].default_value = 1.0
    brick.inputs['Row Height'].default_value = 1.0
    brick.inputs['Color1'].default_value = (*rgb, 1.0)
    brick.inputs['Color2'].default_value = (min(rgb[0] * 1.25, 1.0),
                                            min(rgb[1] * 1.22, 1.0),
                                            min(rgb[2] * 1.18, 1.0), 1.0)
    brick.inputs['Mortar'].default_value = (rgb[0] * 0.5, rgb[1] * 0.5,
                                            rgb[2] * 0.5, 1.0)

    # veinage du bois
    grain = nt.nodes.new('ShaderNodeTexNoise');      grain.location = (-600, -300)
    grain.inputs['Scale'].default_value = 28.0
    grain.inputs['Detail'].default_value = 6.0
    gmap = nt.nodes.new('ShaderNodeMapping');        gmap.location = (-780, -300)
    gmap.inputs['Scale'].default_value = (1.0, 14.0, 1.0)

    mixc = nt.nodes.new('ShaderNodeMixRGB');         mixc.location = (-320, 0)
    mixc.blend_type = 'MULTIPLY'
    mixc.inputs['Fac'].default_value = 0.22

    bump = nt.nodes.new('ShaderNodeBump');           bump.location = (0, -320)
    bump.inputs['Strength'].default_value = 0.14
    bump.inputs['Distance'].default_value = 0.003

    nt.links.new(coord.outputs['Object'], mapping.inputs['Vector'])
    nt.links.new(coord.outputs['Object'], gmap.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], brick.inputs['Vector'])
    nt.links.new(gmap.outputs['Vector'], grain.inputs['Vector'])
    nt.links.new(brick.outputs['Color'], mixc.inputs['Color1'])
    nt.links.new(grain.outputs['Color'], mixc.inputs['Color2'])
    nt.links.new(mixc.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(grain.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

    bsdf.inputs['Roughness'].default_value = gloss
    return mat


def mat_glass(name, tint=(0.92, 0.95, 0.96)):
    mat, nt, bsdf = _new_mat(name)
    bsdf.inputs['Base Color'].default_value = (*tint, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.02
    for k, v in (('Transmission Weight', 1.0), ('Transmission', 1.0), ('IOR', 1.45)):
        if k in bsdf.inputs:
            bsdf.inputs[k].default_value = v
    return mat


def mat_metal(name, rgb=(0.14, 0.14, 0.15), rough=0.35):
    mat, nt, bsdf = _new_mat(name)
    bsdf.inputs['Base Color'].default_value = (*rgb, 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    if 'Metallic' in bsdf.inputs:
        bsdf.inputs['Metallic'].default_value = 0.85
    return mat


def mat_curtain(name, rgb=(0.86, 0.83, 0.76)):
    mat, nt, bsdf = _new_mat(name)
    bsdf.inputs['Base Color'].default_value = (*rgb, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.95
    for k in ('Transmission Weight', 'Transmission'):
        if k in bsdf.inputs:
            bsdf.inputs[k].default_value = 0.35
    return mat


def build_material_library(spec):
    """Construit la bibliotheque de finitions depuis le JSON."""
    lib = {}
    for key, m in spec.get("materials", {}).items():
        kind = m.get("kind", "paint")
        rgb = tuple(m.get("rgb", [0.8, 0.8, 0.8]))
        if kind == "tile":
            lib[key] = mat_tile(key, rgb,
                                grout_rgb=tuple(m.get("grout", [0.72, 0.70, 0.67])),
                                tile_w=m.get("tile_w", 0.60),
                                tile_h=m.get("tile_h", 0.60),
                                gloss=m.get("roughness", 0.12))
        elif kind == "parquet":
            lib[key] = mat_parquet(key, rgb,
                                   plank_w=m.get("plank_w", 0.14),
                                   plank_l=m.get("plank_l", 1.10),
                                   gloss=m.get("roughness", 0.30))
        elif kind == "glass":
            lib[key] = mat_glass(key, rgb)
        elif kind == "metal":
            lib[key] = mat_metal(key, rgb, m.get("roughness", 0.35))
        elif kind == "curtain":
            lib[key] = mat_curtain(key, rgb)
        else:
            lib[key] = mat_paint(key, rgb, m.get("roughness", 0.55))

    # materiaux techniques garantis
    for key, fn in (("_glass", lambda: mat_glass("_glass")),
                    ("_frame", lambda: mat_metal("_frame")),
                    ("_curtain", lambda: mat_curtain("_curtain"))):
        if key not in lib:
            lib[key] = fn()
    return lib


def assign(ob, mat):
    if ob is None or mat is None:
        return
    ob.data.materials.clear()
    ob.data.materials.append(mat)


# --------------------------------------------------------------------------
# GEOMETRIE : MURS DEDUITS DES PIECES
# --------------------------------------------------------------------------

def derive_wall_lines(rooms):
    """
    Deduit les murs a partir des rectangles de pieces.
    Les aretes partagees entre deux pieces fusionnent en une seule cloison.
    Retourne : liste de (axis, coord, start, end, n_rooms)
    """
    segs = {}   # (axis, coord) -> liste d'intervalles

    for r in rooms:
        x0, y0 = r["x"], r["y"]
        x1, y1 = x0 + r["w"], y0 + r["d"]
        # murs perpendiculaires a X (verticaux sur le plan)
        for cx in (x0, x1):
            segs.setdefault(('x', round(cx, 3)), []).append((y0, y1))
        # murs perpendiculaires a Y (horizontaux sur le plan)
        for cy in (y0, y1):
            segs.setdefault(('y', round(cy, 3)), []).append((x0, x1))

    walls = []
    for (axis, coord), intervals in segs.items():
        intervals.sort()
        merged = []
        for s, e in intervals:
            if merged and s <= merged[-1][1] + 1e-6:
                merged[-1][1] = max(merged[-1][1], e)
                merged[-1][2] += 1
            else:
                merged.append([s, e, 1])
        for s, e, n in merged:
            walls.append((axis, coord, s, e, n))
    return walls


def build_shell(spec, lib):
    """Construit sols, plafonds et murs avec ouvertures."""
    h = spec["wall_height"]
    t = spec["wall_thickness"]
    rooms = spec["rooms"]

    floors, ceils = [], []
    for r in rooms:
        cx = r["x"] + r["w"] / 2.0
        cy = r["y"] + r["d"] / 2.0

        f = add_box(f"sol_{r['name']}", (cx, cy, -0.02),
                    (r["w"], r["d"], 0.04))
        assign(f, lib.get(r.get("floor", "")))
        floors.append(f)

        c = add_box(f"plafond_{r['name']}", (cx, cy, h + 0.02),
                    (r["w"], r["d"], 0.04))
        assign(c, lib.get(spec.get("ceiling_material", "")))
        ceils.append(c)

    # murs
    wall_objs = []
    for i, (axis, coord, s, e, n) in enumerate(derive_wall_lines(rooms)):
        length = e - s
        if length < 1e-4:
            continue
        mid = (s + e) / 2.0
        if axis == 'x':
            center = (coord, mid, h / 2.0)
            size = (t, length + t, h)
        else:
            center = (mid, coord, h / 2.0)
            size = (length + t, t, h)
        w = add_box(f"mur_{i}", center, size)
        wall_objs.append(w)

    walls = join_objects(wall_objs, "MURS")

    # ouvertures : portes et fenetres
    cutters = []
    for j, op in enumerate(spec.get("openings", [])):
        ow = op["w"]
        oh = op["h"]
        sill = op.get("sill", 0.0)
        pos = op["pos"]
        coord = op["coord"]
        zc = sill + oh / 2.0
        if op["axis"] == 'x':
            center = (coord, pos, zc)
            size = (t * 4.0, ow, oh)
        else:
            center = (pos, coord, zc)
            size = (ow, t * 4.0, oh)
        cutters.append(add_box(f"cut_{j}", center, size))

    if cutters and walls is not None:
        cutter = join_objects(cutters, "CUTTERS")
        walls = boolean_difference(walls, cutter)

    if walls is not None:
        assign(walls, lib.get(spec.get("wall_material", "")))

    join_objects(floors, "SOLS")
    join_objects(ceils, "PLAFONDS")
    return walls


# --------------------------------------------------------------------------
# ECLAIRAGE
# --------------------------------------------------------------------------

def _interior_side(spec, axis, coord, pos):
    """Retourne +1 ou -1 : la direction qui pointe vers l'interieur de la piece."""
    for r in spec["rooms"]:
        if axis == 'x':
            if r["y"] - 1e-6 <= pos <= r["y"] + r["d"] + 1e-6:
                if abs(r["x"] - coord) < 1e-3:
                    return +1
                if abs(r["x"] + r["w"] - coord) < 1e-3:
                    return -1
        else:
            if r["x"] - 1e-6 <= pos <= r["x"] + r["w"] + 1e-6:
                if abs(r["y"] - coord) < 1e-3:
                    return +1
                if abs(r["y"] + r["d"] - coord) < 1e-3:
                    return -1
    return +1


def build_openings_details(spec, lib):
    """Dormants, vitrages, voilages et huisseries de portes."""
    t = spec["wall_thickness"]
    fw = spec.get("frame_width", 0.055)     # largeur du dormant
    fd = t * 1.02                            # profondeur du dormant
    frames, glasses, curtains = [], [], []

    for i, op in enumerate(spec.get("openings", [])):
        ow, oh = op["w"], op["h"]
        sill = op.get("sill", 0.0)
        pos, coord = op["pos"], op["coord"]
        axis = op["axis"]
        zc = sill + oh / 2.0
        is_win = op.get("type") == "window"

        def box(n, c, s, store):
            store.append(add_box(n, c, s))

        if axis == 'x':
            # barres horizontales (haut / bas)
            box(f"dorm_h{i}a", (coord, pos, sill + fw / 2.0), (fd, ow, fw), frames)
            box(f"dorm_h{i}b", (coord, pos, sill + oh - fw / 2.0), (fd, ow, fw), frames)
            # montants
            box(f"dorm_v{i}a", (coord, pos - ow / 2.0 + fw / 2.0, zc), (fd, fw, oh), frames)
            box(f"dorm_v{i}b", (coord, pos + ow / 2.0 - fw / 2.0, zc), (fd, fw, oh), frames)
            if is_win:
                if ow > 1.5:   # meneau central
                    box(f"men{i}", (coord, pos, zc), (fd, fw * 0.8, oh), frames)
                box(f"vitre{i}", (coord, pos, zc), (0.012, ow - fw * 1.6, oh - fw * 1.6), glasses)
                box(f"appui{i}", (coord, pos, sill - 0.015),
                    (t * 1.9, ow + 0.14, 0.03), frames)
        else:
            box(f"dorm_h{i}a", (pos, coord, sill + fw / 2.0), (ow, fd, fw), frames)
            box(f"dorm_h{i}b", (pos, coord, sill + oh - fw / 2.0), (ow, fd, fw), frames)
            box(f"dorm_v{i}a", (pos - ow / 2.0 + fw / 2.0, coord, zc), (fw, fd, oh), frames)
            box(f"dorm_v{i}b", (pos + ow / 2.0 - fw / 2.0, coord, zc), (fw, fd, oh), frames)
            if is_win:
                if ow > 1.5:
                    box(f"men{i}", (pos, coord, zc), (fw * 0.8, fd, oh), frames)
                box(f"vitre{i}", (pos, coord, zc), (ow - fw * 1.6, 0.012, oh - fw * 1.6), glasses)
                box(f"appui{i}", (pos, coord, sill - 0.015),
                    (ow + 0.14, t * 1.9, 0.03), frames)

        # voilages : deux pans de part et d'autre des grandes fenetres
        if is_win and ow >= 1.2 and spec.get("curtains", True):
            sd = _interior_side(spec, axis, coord, pos)
            off = sd * 0.16
            ctop = min(sill + oh + 0.22, spec["wall_height"] - 0.06)
            ch = ctop - 0.04
            pan_w = ow * 0.34
            for k, sgn in ((0, -1), (1, 1)):
                c_along = pos + sgn * (ow / 2.0 + pan_w * 0.22)
                if axis == 'x':
                    box(f"voile{i}_{k}", (coord + off, c_along, ch / 2.0 + 0.02),
                        (0.03, pan_w, ch), curtains)
                else:
                    box(f"voile{i}_{k}", (c_along, coord + off, ch / 2.0 + 0.02),
                        (pan_w, 0.03, ch), curtains)

    f = join_objects(frames, "DORMANTS")
    assign(f, lib.get(spec.get("frame_material", "_frame"), lib.get("_frame")))
    g = join_objects(glasses, "VITRAGES")
    assign(g, lib.get("_glass"))
    # Cycles : une surface en transmission bloque les rayons d'ombre.
    # On retire le vitrage des rayons d'ombre pour que le soleil entre.
    if g is not None:
        for attr in ("visible_shadow", "is_shadow_catcher"):
            try:
                setattr(g, "visible_shadow", False)
                break
            except Exception:
                pass
        try:
            g.cycles_visibility.shadow = False
        except Exception:
            pass
    c = join_objects(curtains, "VOILAGES")
    assign(c, lib.get(spec.get("curtain_material", "_curtain"), lib.get("_curtain")))


def build_skirting(spec, lib):
    """Plinthes le long des murs, decoupees aux portes."""
    if not spec.get("skirting", True):
        return
    t = spec["wall_thickness"]
    sh = spec.get("skirting_height", 0.085)
    objs = []
    for i, (axis, coord, s, e, n) in enumerate(derive_wall_lines(spec["rooms"])):
        length = e - s
        if length < 1e-4:
            continue
        mid = (s + e) / 2.0
        if axis == 'x':
            objs.append(add_box(f"pl_{i}", (coord, mid, sh / 2.0),
                                (t + 0.028, length + t, sh)))
        else:
            objs.append(add_box(f"pl_{i}", (mid, coord, sh / 2.0),
                                (length + t, t + 0.028, sh)))
    sk = join_objects(objs, "PLINTHES")

    cutters = []
    for j, op in enumerate(spec.get("openings", [])):
        if op.get("type") != "door":
            continue
        if op["axis"] == 'x':
            cutters.append(add_box(f"pc_{j}", (op["coord"], op["pos"], sh / 2.0),
                                   (t * 5.0, op["w"] + 0.02, sh * 3.0)))
        else:
            cutters.append(add_box(f"pc_{j}", (op["pos"], op["coord"], sh / 2.0),
                                   (op["w"] + 0.02, t * 5.0, sh * 3.0)))
    if cutters and sk is not None:
        sk = boolean_difference(sk, join_objects(cutters, "PC"))
    assign(sk, lib.get(spec.get("skirting_material", ""), lib.get("plafond_blanc")))


def build_exterior(spec, lib):
    """Sol exterieur et volumes lointains : donne quelque chose a voir par les fenetres."""
    ext = spec.get("exterior")
    if not ext:
        return
    g = add_box("sol_ext", (ext.get("cx", 3.7), ext.get("cy", 4.4), -0.08),
                (400.0, 400.0, 0.10))
    assign(g, lib.get(ext.get("ground_material", ""), lib.get("plafond_blanc")))
    blocks = []
    for k, b in enumerate(ext.get("blocks", [])):
        blocks.append(add_box(f"ext_{k}",
                              (b["x"], b["y"], b["h"] / 2.0),
                              (b["w"], b["d"], b["h"])))
    bb = join_objects(blocks, "VOLUMES_EXT")
    assign(bb, lib.get(ext.get("block_material", ""), lib.get("plafond_blanc")))


def build_furniture(spec, lib):
    """
    Mobilier parametrique : volumes simples poses depuis le JSON.
    Sert a donner l'echelle et a caler les cadrages.
    A remplacer par des assets reels quand la bibliotheque est en place.
    """
    objs = []
    for f in spec.get("furniture", []):
        cx = f["x"] + f["w"] / 2.0
        cy = f["y"] + f["d"] / 2.0
        cz = f.get("z", 0.0) + f["h"] / 2.0
        ob = add_box("meuble_" + f["name"], (cx, cy, cz),
                     (f["w"], f["d"], f["h"]))
        if f.get("yaw"):
            ob.rotation_euler = (0.0, 0.0, math.radians(f["yaw"]))
        assign(ob, lib.get(f.get("material", "")))
        objs.append(ob)
    return objs


def build_lighting(spec):
    """Soleil + ciel + appoints interieurs."""
    world = bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.inputs['Strength'].default_value = spec.get("sky_strength", 2.2)
    try:
        sky = nt.nodes.new('ShaderNodeTexSky')
        sky.sky_type = 'NISHITA'
        sky.sun_elevation = math.radians(spec.get("sun_elevation", 42.0))
        sky.sun_rotation = math.radians(spec.get("sun_rotation", 200.0))
        nt.links.new(sky.outputs['Color'], bg.inputs['Color'])
    except Exception:
        bg.inputs['Color'].default_value = (0.55, 0.70, 0.95, 1.0)
    nt.links.new(bg.outputs['Background'], out.inputs['Surface'])

    # soleil directionnel
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 8))
    sun = bpy.context.active_object
    sun.data.energy = spec.get("sun_energy", 3.0)
    sun.data.angle = math.radians(1.5)
    sun.rotation_euler = (math.radians(90 - spec.get("sun_elevation", 42.0)),
                          0,
                          math.radians(spec.get("sun_rotation", 200.0)))

    # appoints : une area light au plafond de chaque piece
    h = spec["wall_height"]
    for r in spec["rooms"]:
        if not r.get("light", True):
            continue
        bpy.ops.object.light_add(
            type='AREA',
            location=(r["x"] + r["w"] / 2.0, r["y"] + r["d"] / 2.0, h - 0.12))
        la = bpy.context.active_object
        la.data.shape = 'RECTANGLE'
        la.data.size = max(r["w"] * 0.5, 0.6)
        la.data.size_y = max(r["d"] * 0.5, 0.6)
        la.data.energy = r.get("light_energy", 45.0)
        la.data.color = (1.0, 0.95, 0.88)


# --------------------------------------------------------------------------
# CAMERAS ET RENDU
# --------------------------------------------------------------------------

def make_camera(name, loc, yaw_deg, pitch_deg=0.0, lens=20.0, pano=False):
    cam_data = bpy.data.cameras.new(name)
    if pano:
        cam_data.type = 'PANO'
        for attr, val in (("panorama_type", 'EQUIRECTANGULAR'),):
            try:
                setattr(cam_data, attr, val)
            except Exception:
                try:
                    setattr(cam_data.cycles, attr, val)
                except Exception:
                    pass
    else:
        cam_data.lens = lens
    cam = bpy.data.objects.new(name, cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = loc
    cam.rotation_euler = (math.radians(90.0 - pitch_deg), 0.0,
                          math.radians(yaw_deg))
    return cam


def setup_render(quality):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.use_denoising = True
    sc.render.image_settings.file_format = 'PNG'
    sc.view_settings.view_transform = 'AgX' if 'AgX' in [
        v.identifier for v in
        sc.view_settings.bl_rna.properties['view_transform'].enum_items
    ] else 'Filmic'
    sc.render.film_transparent = False

    presets = {
        "preview": dict(res=(960, 540), samples=40, bounces=8, pano=(1536, 768)),
        "mid":     dict(res=(1280, 720), samples=56, bounces=8, pano=(1920, 960)),
        "final":   dict(res=(1920, 1080), samples=180, bounces=10, pano=(4096, 2048)),
    }
    p = presets.get(quality, presets["preview"])
    sc.cycles.samples = p["samples"]
    sc.cycles.max_bounces = p["bounces"]
    sc.cycles.diffuse_bounces = p["bounces"]
    sc.cycles.glossy_bounces = p["bounces"]
    sc.cycles.transmission_bounces = p["bounces"]
    sc.cycles.use_fast_gi = False
    return p



def setup_depth_pass(outdir):
    """
    Active la passe Z et l'ecrit en PNG normalise et inverse
    (proche = clair), format attendu par un ControlNet depth.
    API compositeur Blender 5.x : groupe de noeuds, pas de node_tree.
    """
    sc = bpy.context.scene
    vl = bpy.context.view_layer
    vl.use_pass_z = True
    sc.use_nodes = True

    ng = bpy.data.node_groups.new("ArchgenComp", "CompositorNodeTree")
    try:
        ng.interface.new_socket("Image", in_out='OUTPUT',
                                socket_type='NodeSocketColor')
    except Exception:
        pass
    sc.compositing_node_group = ng

    rl = ng.nodes.new('CompositorNodeRLayers');     rl.location = (0, 0)
    gout = ng.nodes.new('NodeGroupOutput');         gout.location = (820, 60)
    norm = ng.nodes.new('CompositorNodeNormalize'); norm.location = (280, -200)
    inv = ng.nodes.new('CompositorNodeInvert');     inv.location = (460, -200)
    fout = ng.nodes.new('CompositorNodeOutputFile');fout.location = (820, -200)

    # Blender 5.x : directory / file_name remplacent base_path / file_slots
    for attr, val in (("directory", outdir), ("base_path", outdir)):
        try:
            setattr(fout, attr, val)
        except Exception:
            pass
    try:
        fout.file_name = "depth_"
    except Exception:
        pass
    try:
        fout.format.file_format = 'PNG'
        fout.format.color_mode = 'BW'
        fout.format.color_depth = '16'
    except Exception:
        pass
    if not fout.inputs:
        for coll_name in ("file_slots", "items", "layer_slots"):
            coll = getattr(fout, coll_name, None)
            if coll is not None:
                try:
                    coll.new("depth_")
                    break
                except Exception:
                    continue

    if gout.inputs:
        ng.links.new(rl.outputs['Image'], gout.inputs[0])

    zsock = rl.outputs.get('Depth') or rl.outputs.get('Z')
    if zsock is None:
        print("[archgen] ATTENTION : pas de sortie Depth", flush=True)
        return fout
    ng.links.new(zsock, norm.inputs[0])
    inv_in = inv.inputs.get('Color') or inv.inputs[1]
    ng.links.new(norm.outputs[0], inv_in)
    ng.links.new(inv.outputs[0], fout.inputs[0])
    return fout


def set_depth_name(fout, name):
    if fout is None:
        return
    for attr in ("file_name",):
        try:
            setattr(fout, attr, f"depth_{name}_")
            return
        except Exception:
            pass
    try:
        fout.file_slots[0].path = f"depth_{name}_"
    except Exception:
        pass

def render_to(cam, path, res):
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"[archgen] rendu -> {path}", flush=True)


# --------------------------------------------------------------------------
# MAIN
# --------------------------------------------------------------------------


def render_walkthrough(spec, outdir, p, fout=None):
    """
    Rend la sequence de parcours : chaque point devient une image.
    Deux points consecutifs = un clip de 5s (first frame / last frame).
    """
    wt = spec.get("walkthrough")
    if not wt:
        return []
    pts = wt.get("waypoints", [])
    secs = wt.get("clip_seconds", 5)
    frames = []
    for i, w in enumerate(pts):
        nm = f"wt_{i:02d}"
        cam = make_camera("cam_" + nm,
                          (w["x"], w["y"], w.get("z", 1.58)),
                          w["yaw"], w.get("pitch", 0.0),
                          w.get("lens", 21.0))
        set_depth_name(fout, nm)
        render_to(cam, os.path.join(outdir, nm + ".png"), p["res"])
        frames.append(dict(index=i, name=nm, file=nm + ".png",
                           x=w["x"], y=w["y"], z=w.get("z", 1.58),
                           yaw=w["yaw"], note=w.get("note", "")))

    clips = []
    for i in range(len(frames) - 1):
        clips.append(dict(
            clip=f"clip_{i:02d}",
            first_frame=frames[i]["file"],
            last_frame=frames[i + 1]["file"],
            seconds=secs,
            prompt_hint=frames[i].get("note") or frames[i + 1].get("note") or ""))

    with open(os.path.join(outdir, "walkthrough.json"), "w", encoding="utf-8") as fh:
        json.dump(dict(unit=spec["name"], seconds_total=secs * len(clips),
                       frames=frames, clips=clips), fh, indent=2,
                  ensure_ascii=False)
    print(f"[archgen] parcours : {len(frames)} images, {len(clips)} clips, "
          f"{secs * len(clips)}s", flush=True)
    return frames


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument("spec")
    ap.add_argument("--quality", default="preview",
                    choices=["preview", "mid", "final"])
    ap.add_argument("--outdir", default=None)
    ap.add_argument("--only", default=None,
                    help="rendre une seule vue par nom")
    ap.add_argument("--no-pano", action="store_true")
    ap.add_argument("--walk", action="store_true",
                    help="rendre la sequence de parcours")
    ap.add_argument("--depth", action="store_true",
                    help="exporter aussi la passe de profondeur")
    ap.add_argument("--save-blend", action="store_true")
    args = ap.parse_args(argv)

    with open(args.spec, "r", encoding="utf-8") as fh:
        spec = json.load(fh)

    outdir = args.outdir or os.path.join(
        os.path.dirname(os.path.abspath(args.spec)), "out", spec["name"])
    os.makedirs(outdir, exist_ok=True)

    wipe_scene()
    lib = build_material_library(spec)
    build_shell(spec, lib)
    build_openings_details(spec, lib)
    build_skirting(spec, lib)
    build_exterior(spec, lib)
    build_furniture(spec, lib)
    build_lighting(spec)
    p = setup_render(args.quality)
    fout = setup_depth_pass(outdir) if args.depth else None

    # vues perspective par piece
    keyframes = []
    for v in spec.get("views", []):
        if args.only and v["name"] != args.only:
            continue
        cam = make_camera("cam_" + v["name"],
                          (v["x"], v["y"], v.get("z", 1.55)),
                          v["yaw"], v.get("pitch", 0.0),
                          v.get("lens", 20.0))
        set_depth_name(fout, v["name"])
        render_to(cam, os.path.join(outdir, f"{v['name']}.png"), p["res"])
        keyframes.append(dict(name=v["name"], x=v["x"], y=v["y"],
                              z=v.get("z", 1.55), yaw=v["yaw"],
                              file=f"{v['name']}.png"))

    # panoramas 360 equirectangulaires
    if not args.no_pano:
        for pt in spec.get("pano_points", []):
            if args.only and pt["name"] != args.only:
                continue
            cam = make_camera("pano_" + pt["name"],
                              (pt["x"], pt["y"], pt.get("z", 1.65)),
                              pt.get("yaw", 0.0), pano=True)
            render_to(cam, os.path.join(outdir, f"360_{pt['name']}.png"),
                      p["pano"])

    if args.walk:
        render_walkthrough(spec, outdir, p, fout)

    with open(os.path.join(outdir, "keyframes.json"), "w", encoding="utf-8") as fh:
        json.dump(dict(unit=spec["name"], keyframes=keyframes), fh, indent=2)

    if args.save_blend:
        bpy.ops.wm.save_as_mainfile(
            filepath=os.path.join(outdir, f"{spec['name']}.blend"))

    print(f"[archgen] termine : {outdir}", flush=True)


if __name__ == "__main__":
    main()
