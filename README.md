# SIG Clean

Tema limpo, cantos retos e melhorias de usabilidade para os sistemas do **SIG** (<a href="https://sig.iffarroupilha.edu.br/sigaa" target="_blank" rel="noopener noreferrer"><code>https://sig.iffarroupilha.edu.br</code></a>) do IFFar (**SIGAA**, **SIPAC**, **SIGGP**, **SIGPP**, **SIGED** e **SIGAdmin**), mantendo a identidade visual original.

## O que muda

### Geral e Visual
- **Tipografia Inter e leitura nítida**: corrige textos minúsculos (`6pt`–`10px`), melhora contraste, espaçamento das tabelas, formulários e títulos sem usar bordas arredondadas nem gradientes 3D antigos.
- **Layout amplo e limpo**: remove o fundo quadriculado antigo, usa fundo neutro (`#fafafa`), cabeçalho/rodapé em toda a largura e painéis alinhados (mantendo os ícones originais do sistema).
- **Popup de configuração** *(extensão)*: ligue ou desligue cada recurso individualmente direto pelo ícone da extensão na barra do navegador.
- **Páginas de impressão intactas**: detecta atestados, históricos, declarações e relatórios com botão de imprimir para não alterar o layout A4 original.

### Portal do Discente
- **Notas e Frequência direto de cada Turma Virtual**: barra em **Turmas do Semestre** com coleta manual ou automática (a cada 30 min) das notas parciais (`Ver Notas`) e frequência real (`Mapa de Frequências`) de cada disciplina, exibindo badges clicáveis abaixo de cada matéria.
- **Modal detalhado de Notas e Frequência**:
  - Tabela com todas as avaliações cadastradas, tooltips com nome completo/peso/máximo e fórmula real da disciplina (`Média Ponderada`, `Média Aritmética` ou `Soma`).
  - Cálculo automático de quanto você já tem na `NFSA` (considerando `0` nas avaliações em branco), quanto falta para `7,0`, quanto precisaria no exame (`NFPE = NFSA × 0,6 + NE × 0,4 ≥ 5,0`), além de simulador manual.
  - Barra de frequência vs. mínimo de 75%, quantas faltas ainda restam (`pode +X`), quantas aulas faltam e lista de datas com falta.
- **Horários legíveis**: exibe abaixo de códigos como `4N1234` uma legenda discreta (`Qua · Noite (1–4º)`).
- **Menos ruído**: oculta o card amarelo de notícias/tutoriais (configurável no popup), o painel vazio de Comunidades Virtuais e o link `"Minhas avaliações não aparecem!?"`.

### Navegação, Fóruns e Formulários
- **Busca rápida global (`Ctrl+K`)**: encontre e abra disciplinas, tarefas/atividades, seções e tópicos da Turma Virtual, atalhos do cabeçalho e qualquer opção do menu sem caçar nos submenus.
- **Turma Virtual (AVA)**: destaques em `Presente` / `Falta(s)` no `Mapa de Frequências` e hierarquia clara nos tópicos de aula e formulários.
- **Drag & Drop de arquivos**: envolve campos `input[type="file"]` em uma área compacta para arrastar e soltar, mantendo o envio original.
- **Calendário popover**: substitui o popup legado `jscalendar-DB` por um seletor limpo com escolha rápida de mês/ano, **Hoje** e **Limpar**.

---

## Instalação

### Opção 1 — Userscript em 1 clique (Recomendado — todos os navegadores)

Usando **Tampermonkey** ou **Violentmonkey**, a instalação é feita em 1 clique e recebe atualizações automáticas:

1. Instale uma extensão de userscripts no seu navegador:
   - **Chrome / Brave / Edge / Opera / Vivaldi**: <a href="https://chromewebstore.google.com/detail/violentmonkey/jinjaccalgkegednnccohejagnlnfdag" target="_blank" rel="noopener noreferrer">Violentmonkey</a> ou <a href="https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo" target="_blank" rel="noopener noreferrer">Tampermonkey</a>
   - **Firefox / Zen / LibreWolf**: <a href="https://addons.mozilla.org/firefox/addon/violentmonkey/" target="_blank" rel="noopener noreferrer">Violentmonkey</a> ou <a href="https://addons.mozilla.org/firefox/addon/tampermonkey/" target="_blank" rel="noopener noreferrer">Tampermonkey</a>
2. Clique no link abaixo para instalar o script:

   👉 **<a href="https://raw.githubusercontent.com/ArthurWillers/sigaa-clean-light/main/userscript/sigaa-clean.user.js" target="_blank" rel="noopener noreferrer">Instalar SIG Clean (.user.js)</a>**

3. Na aba que abrir, clique em **Instalar** / **Confirmar instalação**.
4. Acesse o SIGAA e recarregue a página (`F5`).

---

### Opção 2 — Extensão (sem Tampermonkey, com popup de ajustes)

Baixe o arquivo **`sigaa-clean.zip`** na página de <a href="https://github.com/ArthurWillers/sigaa-clean-light/releases/latest" target="_blank" rel="noopener noreferrer"><strong>Releases</strong></a> e extraia a pasta no seu computador (ou faça `git clone` deste repositório e use a pasta `extension/`).

#### Chrome / Chromium / Brave / Edge / Opera
1. Abra a página de extensões do navegador (`chrome://extensions`, `brave://extensions`, `edge://extensions` ou `opera://extensions`).
2. Ative o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** (*Load unpacked*) e selecione a pasta `extension/`.

#### Mozilla Firefox / Zen / LibreWolf
> O Firefox exige assinatura para extensões permanentes fora da loja Mozilla. Para uso permanente no Firefox sem loja, recomendamos a **Opção 1 (Violentmonkey/Tampermonkey)**.

Para testar temporariamente como extensão:
1. Abra `about:debugging#/runtime/this-firefox`.
2. Clique em **Carregar extensão temporária...**.
3. Selecione o arquivo `manifest.json` dentro da pasta `extension/`.

---

## Desenvolvimento

- Os arquivos fonte ficam em `extension/` (`sigaa.js`, `sigaa.css`, `popup.*`, `manifest.json`).
- O userscript em `userscript/sigaa-clean.user.js` é gerado automaticamente a partir de `extension/`:

```bash
node scripts/build-userscript.mjs
```
