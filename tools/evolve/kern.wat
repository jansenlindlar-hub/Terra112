(module
  (import "e" "m" (memory 1))
  ;; Schicht vorwärts: y[j] = f(Zeile j von w · x); s: Zeilenlänge (Vielfaches von 4), o: Zeilen, act: 1 = geknickt
  (func (export "vor") (param $w i32) (param $x i32) (param $y i32) (param $s i32) (param $o i32) (param $act i32)
    (local $ye i32) (local $xa i32) (local $xe i32) (local $p i32) (local $a v128) (local $b v128) (local $c v128) (local $d v128) (local $r f32)
    (local.set $ye (i32.add (local.get $y) (i32.shl (local.get $o) (i32.const 2))))
    (local.set $xe (i32.add (local.get $x) (i32.shl (local.get $s) (i32.const 2))))
    (local.set $xa (i32.add (local.get $x) (i32.shl (i32.and (local.get $s) (i32.const -16)) (i32.const 2))))
    (block $aus (loop $zeile
      (br_if $aus (i32.ge_u (local.get $y) (local.get $ye)))
      (local.set $a (v128.const f32x4 0 0 0 0)) (local.set $b (v128.const f32x4 0 0 0 0)) (local.set $c (v128.const f32x4 0 0 0 0)) (local.set $d (v128.const f32x4 0 0 0 0))
      (local.set $p (local.get $x))
      (block $a16 (loop $l16
        (br_if $a16 (i32.ge_u (local.get $p) (local.get $xa)))
        (local.set $a (f32x4.add (local.get $a) (f32x4.mul (v128.load (local.get $w)) (v128.load (local.get $p)))))
        (local.set $b (f32x4.add (local.get $b) (f32x4.mul (v128.load offset=16 (local.get $w)) (v128.load offset=16 (local.get $p)))))
        (local.set $c (f32x4.add (local.get $c) (f32x4.mul (v128.load offset=32 (local.get $w)) (v128.load offset=32 (local.get $p)))))
        (local.set $d (f32x4.add (local.get $d) (f32x4.mul (v128.load offset=48 (local.get $w)) (v128.load offset=48 (local.get $p)))))
        (local.set $w (i32.add (local.get $w) (i32.const 64))) (local.set $p (i32.add (local.get $p) (i32.const 64))) (br $l16)))
      (block $a4 (loop $l4
        (br_if $a4 (i32.ge_u (local.get $p) (local.get $xe)))
        (local.set $a (f32x4.add (local.get $a) (f32x4.mul (v128.load (local.get $w)) (v128.load (local.get $p)))))
        (local.set $w (i32.add (local.get $w) (i32.const 16))) (local.set $p (i32.add (local.get $p) (i32.const 16))) (br $l4)))
      (local.set $a (f32x4.add (f32x4.add (local.get $a) (local.get $b)) (f32x4.add (local.get $c) (local.get $d))))
      (local.set $r (f32.add (f32.add (f32x4.extract_lane 0 (local.get $a)) (f32x4.extract_lane 1 (local.get $a))) (f32.add (f32x4.extract_lane 2 (local.get $a)) (f32x4.extract_lane 3 (local.get $a)))))
      (if (i32.and (local.get $act) (f32.lt (local.get $r) (f32.const 0))) (then (local.set $r (f32.mul (local.get $r) (f32.const 0.1)))))
      (f32.store (local.get $y) (local.get $r)) (local.set $y (i32.add (local.get $y) (i32.const 4))) (br $zeile))))
  ;; Schicht rückwärts: g += d ⊗ x, u += d · w
  (func (export "rueck") (param $w i32) (param $g i32) (param $x i32) (param $d i32) (param $u i32) (param $s i32) (param $o i32)
    (local $de i32) (local $i i32) (local $n i32) (local $q v128) (local $f f32)
    (local.set $de (i32.add (local.get $d) (i32.shl (local.get $o) (i32.const 2)))) (local.set $n (i32.shl (local.get $s) (i32.const 2)))
    (block $aus (loop $zeile
      (br_if $aus (i32.ge_u (local.get $d) (local.get $de)))
      (local.set $f (f32.load (local.get $d)))
      (if (f32.ne (local.get $f) (f32.const 0)) (then
        (local.set $q (f32x4.splat (local.get $f))) (local.set $i (i32.const 0))
        (loop $l4
          (v128.store (i32.add (local.get $g) (local.get $i)) (f32x4.add (v128.load (i32.add (local.get $g) (local.get $i))) (f32x4.mul (local.get $q) (v128.load (i32.add (local.get $x) (local.get $i))))))
          (v128.store (i32.add (local.get $u) (local.get $i)) (f32x4.add (v128.load (i32.add (local.get $u) (local.get $i))) (f32x4.mul (local.get $q) (v128.load (i32.add (local.get $w) (local.get $i))))))
          (local.set $i (i32.add (local.get $i) (i32.const 16))) (br_if $l4 (i32.lt_u (local.get $i) (local.get $n))))))
      (local.set $d (i32.add (local.get $d) (i32.const 4))) (local.set $w (i32.add (local.get $w) (local.get $n))) (local.set $g (i32.add (local.get $g) (local.get $n))) (br $zeile))))
  ;; Ein Lernschritt (Adam) über n Gewichte; die Steigungen werden dabei gelöscht
  (func (export "adam") (param $w i32) (param $g i32) (param $m i32) (param $v i32) (param $n i32) (param $r f32) (param $wd f32)
    (local $e i32) (local $q v128) (local $a v128) (local $b v128) (local $x v128) (local $R v128) (local $D v128)
    (local.set $e (i32.add (local.get $w) (i32.shl (local.get $n) (i32.const 2)))) (local.set $R (f32x4.splat (local.get $r))) (local.set $D (f32x4.splat (local.get $wd)))
    (block $aus (loop $l
      (br_if $aus (i32.ge_u (local.get $w) (local.get $e)))
      (local.set $q (v128.load (local.get $g))) (local.set $a (v128.load (local.get $m))) (local.set $b (v128.load (local.get $v))) (local.set $x (v128.load (local.get $w)))
      (local.set $a (f32x4.add (local.get $a) (f32x4.mul (v128.const f32x4 0.1 0.1 0.1 0.1) (f32x4.sub (local.get $q) (local.get $a)))))
      (local.set $b (f32x4.add (local.get $b) (f32x4.mul (v128.const f32x4 0.001 0.001 0.001 0.001) (f32x4.sub (f32x4.mul (local.get $q) (local.get $q)) (local.get $b)))))
      (v128.store (local.get $m) (local.get $a)) (v128.store (local.get $v) (local.get $b)) (v128.store (local.get $g) (v128.const f32x4 0 0 0 0))
      (v128.store (local.get $w) (f32x4.sub (local.get $x) (f32x4.mul (local.get $R) (f32x4.add (f32x4.div (local.get $a) (f32x4.add (f32x4.sqrt (local.get $b)) (v128.const f32x4 1e-7 1e-7 1e-7 1e-7))) (f32x4.mul (local.get $D) (local.get $x))))))
      (local.set $w (i32.add (local.get $w) (i32.const 16))) (local.set $g (i32.add (local.get $g) (i32.const 16))) (local.set $m (i32.add (local.get $m) (i32.const 16))) (local.set $v (i32.add (local.get $v) (i32.const 16))) (br $l)))))
