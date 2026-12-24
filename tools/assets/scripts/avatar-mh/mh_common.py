"""Gemeinsamer Vorspann: MPFB als Erweiterung im Blender-Python-Modul einschalten."""
import bpy, sys, os, shutil, importlib
SRC = '/home/claude/avatar_build/mpfb2/src/mpfb'
def enable_mpfb():
    ext = bpy.utils.user_resource('EXTENSIONS', path='user_default', create=True)
    dst = os.path.join(ext, 'mpfb')
    if not os.path.isdir(dst): shutil.copytree(SRC, dst)
    import addon_utils
    addon_utils.extensions_refresh() if hasattr(addon_utils, 'extensions_refresh') else None
    addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)
def svc(mod, key):
    for name in list(sys.modules):
        if name.endswith(mod):
            m = importlib.import_module(name)
            if hasattr(m, key): return getattr(m, key)
    raise ValueError(mod + '.' + key)
