self.onmessage = ({ data: message }) => {
  try {
    const dims = message.dims;
    const SourceArray = self[message.dataType];
    if (!SourceArray) throw new Error('Unsupported annotation data type for 3D surface.');
    const source = new SourceArray(message.buffer);
    const [nx, ny, nz] = dims;
    // The annotation grid is 228×264×160. Building marching tetrahedra at
    // half resolution creates millions of short-lived objects in some
    // browsers. A 4-voxel occupancy grid keeps the glass surface lightweight
    // while retaining the overall anatomy silhouette.
    const step = 4;
    const sx = Math.ceil(nx / step), sy = Math.ceil(ny / step), sz = Math.ceil(nz / step);
    const field = new Float32Array(sx * sy * sz);
    const atSource = (x, y, z) => x + nx * (y + ny * z);
    const atField = (x, y, z) => x + sx * (y + sy * z);

    for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
      let count = 0, samples = 0;
      for (let dz = 0; dz < step && z * step + dz < nz; dz++)
        for (let dy = 0; dy < step && y * step + dy < ny; dy++)
          for (let dx = 0; dx < step && x * step + dx < nx; dx++) {
            samples++;
            if (Number(source[atSource(x * step + dx, y * step + dy, z * step + dz)]) !== 0) count++;
          }
      field[atField(x, y, z)] = count / samples;
    }

    const gx = new Float32Array(field.length), gy = new Float32Array(field.length), gz = new Float32Array(field.length);
    const sample = (x, y, z) => field[atField(Math.max(0, Math.min(sx - 1, x)), Math.max(0, Math.min(sy - 1, y)), Math.max(0, Math.min(sz - 1, z)))];
    for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
      const i = atField(x, y, z);
      gx[i] = sample(x + 1, y, z) - sample(x - 1, y, z);
      gy[i] = sample(x, y + 1, z) - sample(x, y - 1, z);
      gz[i] = sample(x, y, z + 1) - sample(x, y, z - 1);
    }

    const corners = [[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
    const tetrahedra = [[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
    const edges = [[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
    const iso = 0.5, maxDim = Math.max(nx, ny, nz), positions = [], normals = [];
    const vertex = (a, b) => {
      let t = (iso - a.v) / (b.v - a.v);
      t = Math.max(0, Math.min(1, t));
      const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
      const normal = [
        a.gx + (b.gx - a.gx) * t,
        a.gy + (b.gy - a.gy) * t,
        a.gz + (b.gz - a.gz) * t
      ];
      const length = Math.hypot(...normal) || 1;
      return {
        p: [(x * step - (nx - 1) / 2) * 2 / maxDim, (y * step - (ny - 1) / 2) * 2 / maxDim, (z * step - (nz - 1) / 2) * 2 / maxDim],
        n: normal.map(value => value / length)
      };
    };
    const emit = (a, b, c) => {
      for (const v of [a,b,c]) { positions.push(...v.p); normals.push(...v.n); }
    };
    const crossing = values => {
      const inside=values.filter(v=>v.v>=iso),outside=values.filter(v=>v.v<iso);
      if(inside.length===1){emit(vertex(inside[0],outside[0]),vertex(inside[0],outside[1]),vertex(inside[0],outside[2]));}
      else if(inside.length===3){emit(vertex(outside[0],inside[0]),vertex(outside[0],inside[2]),vertex(outside[0],inside[1]));}
      else if(inside.length===2){const ac=vertex(inside[0],outside[0]),ad=vertex(inside[0],outside[1]),bc=vertex(inside[1],outside[0]),bd=vertex(inside[1],outside[1]);emit(ac,ad,bc);emit(ad,bd,bc);}
    };

    const cornerFieldIds = new Int32Array(8);
    for (let z = 0; z < sz - 1; z++) for (let y = 0; y < sy - 1; y++) for (let x = 0; x < sx - 1; x++) {
      let inside=0;for(let c=0;c<8;c++){const [dx,dy,dz]=corners[c],i=atField(x+dx,y+dy,z+dz);cornerFieldIds[c]=i;if(field[i]>=iso)inside++;}
      if (!inside || inside === 8) continue;
      const cube = corners.map(([dx,dy,dz],c) => {const i=cornerFieldIds[c];return{x:x+dx,y:y+dy,z:z+dz,v:field[i],gx:gx[i],gy:gy[i],gz:gz[i]};});
      for (const ids of tetrahedra) {
        const tetra = ids.map(i => cube[i]);
        let count=0; for (const v of tetra) if (v.v >= iso) count++;
        if (count === 0 || count === 4) continue;
        crossing(tetra);
      }
    }
    if (!positions.length) throw new Error('No brain surface could be extracted from the annotation.');
    const positionBuffer = new Float32Array(positions), normalBuffer = new Float32Array(normals);
    self.postMessage({ positions: positionBuffer.buffer, normals: normalBuffer.buffer, vertices: positionBuffer.length / 3 }, [positionBuffer.buffer, normalBuffer.buffer]);
  } catch (error) {
    self.postMessage({ error: error?.message || String(error) });
  }
};
