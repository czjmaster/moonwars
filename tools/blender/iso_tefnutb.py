"""TEFNUT WHEN SHE IS YOURS (update407): Pegasus's carrier as the yard sells her — one hangar, and two bays free where the second one was. All the rest is iso_tefnut.py.
python3 tools/blender/iso_tefnutb.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
YOURS = True; _p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'iso_tefnut.py'); _s = open(_p, encoding='utf-8').read(); exec(compile(_s[:_s.rindex("if __name__ == '__main__':")], _p, 'exec'))
if __name__ == '__main__': alone(sys.argv)
