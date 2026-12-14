// Genera og-image.jpg (1200x630) da og-image.svg brand A: nel repo sta solo
// la sorgente vettoriale, il JPG nasce a ogni build.
import sharp from 'sharp'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')
await sharp(join(pub, 'og-image.svg')).jpeg({ quality: 90 }).toFile(join(pub, 'og-image.jpg'))
console.log('og-image.jpg generata da og-image.svg')
