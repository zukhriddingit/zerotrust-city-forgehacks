import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Bake the pieces of each model into one vertex-coloured mesh, including trim,
// windows and trees. No React object or draw call for every little brick.
export class Model {
  private parts: BufferGeometry[] = [];

  private piece(
    g: BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    tilt = 0,
    roll = 0,
  ) {
    g.applyMatrix4(
      new Matrix4().compose(
        new Vector3(x, y, z),
        new Quaternion().setFromEuler(new Euler(tilt, yaw, roll, "YXZ")),
        new Vector3(1, 1, 1),
      ),
    );
    const c = new Color(color);
    const colors = new Float32Array(g.getAttribute("position").count * 3);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    g.deleteAttribute("uv");
    g.setAttribute("color", new BufferAttribute(colors, 3));
    this.parts.push(g);
  }

  box(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    tilt = 0,
    roll = 0,
  ) {
    this.piece(new BoxGeometry(w, h, d), c, x, y, z, yaw, tilt, roll);
  }

  drum(
    c: string,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    sides = 16,
    top = r,
    tilt = 0,
    yaw = 0,
  ) {
    this.piece(new CylinderGeometry(top, r, h, sides), c, x, y, z, yaw, tilt);
  }

  finish() {
    const result = mergeGeometries(this.parts)!;
    this.parts.forEach((g) => g.dispose());
    this.parts = [];
    return result;
  }
}

export const card = "#ffefca",
  stone = "#e7c68e",
  gold = "#e3a248",
  copper = "#ac542e",
  teal = "#286069",
  dark = "#20343b",
  lamp = "#ffdb71",
  red = "#ae1929";
