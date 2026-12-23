# Generador de carruseles DIZGO

Genera carruseles de Instagram (PNG 1080×1350) con la identidad de marca de dizgo.app:
fondo `#05080F`, acento dorado `#E8A020`, Manrope (títulos), DM Sans (texto), JetBrains Mono (cifras).

## Uso

```bash
cd tools/carruseles
mkdir -p fonts && cd fonts
npm pack @fontsource/manrope @fontsource/dm-sans @fontsource/jetbrains-mono
for f in *.tgz; do tar xzf "$f" && mv package "${f%.tgz}"; done
cd .. && node build.js ./out   # requiere Playwright
```

Las imágenes publicadas viven en `assets/ig/<tema>/NN.png` y se sirven en
`https://www.dizgo.app/assets/ig/<tema>/NN.png`, de donde las toma Metricool para programar.
