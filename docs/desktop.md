# Instalação no Desktop (Windows, Linux e macOS)

Você pode usar o **SIG Clean** no computador como **Userscript** (com atualizações automáticas) ou como **Extensão** (com popup de configurações na barra do navegador).

---

## Opção 1 — Userscript em 1 clique (Recomendado)

Funciona em qualquer navegador desktop com **Violentmonkey** ou **Tampermonkey**, recebendo atualizações automáticas via `@updateURL` e `@downloadURL`.

1. Instale uma extensão gerenciadora de userscripts:
   - **Chrome / Brave / Edge / Opera / Vivaldi**: [Violentmonkey](https://chromewebstore.google.com/detail/violentmonkey/jinjaccalgkegednnccohejagnlnfdag) ou [Tampermonkey](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
   - **Firefox / Zen / LibreWolf**: [Violentmonkey](https://addons.mozilla.org/firefox/addon/violentmonkey/) ou [Tampermonkey](https://addons.mozilla.org/firefox/addon/tampermonkey/)
2. Abra o link direto do script:

   👉 **[Instalar `sigaa-clean.user.js`](https://raw.githubusercontent.com/ArthurWillers/sigaa-clean-light/main/userscript/sigaa-clean.user.js)**

3. Na tela da extensão que abrir, clique em **Instalar** / **Confirmar instalação**.
4. Acesse o SIGAA/SIPAC e recarregue a página (`F5`).

---

## Opção 2 — Extensão local (com popup de ajustes)

Baixe o **Source code (zip)** na página de [Releases](https://github.com/ArthurWillers/sigaa-clean-light/releases/latest) e extraia no seu computador (ou faça `git clone` do repositório) e use a pasta `extension/`.

### Chrome / Chromium / Brave / Edge / Opera
1. Abra a página de extensões do navegador (`chrome://extensions`, `brave://extensions`, `edge://extensions` ou `opera://extensions`).
2. Ative o **Modo do desenvolvedor** (*Developer mode*).
3. Clique em **Carregar sem compactação** (*Load unpacked*) e selecione a pasta extraída (`extension/`).
4. Clique no ícone do **SIG Clean** na barra do navegador para ligar ou desligar recursos individualmente.

### Firefox / Zen / LibreWolf
> O Firefox exige assinatura para extensões permanentes fora da loja Mozilla. Para uso permanente no Firefox, utilize a **Opção 1 (Userscript)**.

Para carregar temporariamente:
1. Abra `about:debugging#/runtime/this-firefox`.
2. Clique em **Carregar extensão temporária...**.
3. Selecione o arquivo `manifest.json` dentro da pasta `extension/`.

---

[← Voltar ao README](../README.md)
