# SIG Clean

Tema limpo, cantos retos, responsividade mobile e melhorias de usabilidade para os sistemas do **SIG** ([`sig.iffarroupilha.edu.br`](https://sig.iffarroupilha.edu.br/sigaa)) do IFFar (**SIGAA**, **SIPAC**, **SIGGP**, **SIGPP**, **SIGED** e **SIGAdmin**), mantendo a identidade visual e os ícones originais.

## Recursos principais

- **Visual limpo e legível**: tipografia Inter, fundo neutro (`#fafafa`), cantos retos (`border-radius: 0`), tabelas/formulários organizados e páginas de impressão (atestados, históricos, declarações) mantidas intactas.
- **Notas & Frequência no Portal**: coleta direta de cada Turma Virtual (manual ou automática a cada 30 min) com badges clicáveis, modal detalhado, fórmulas reais (Média Ponderada, Aritmética, Soma e Ensino Médio com 2 semestres 40%/60%), cálculo de exame (`NFPE ≥ 5,0`) e simulador de `NFSA`.
- **Turma Virtual padronizada**: converte turmas com Menu Superior para a mesma barra lateral esquerda, destaca `Presente`/`Falta(s)` no mapa de frequências e organiza tópicos de aula.
- **Produtividade**: busca rápida global (`Ctrl+K`), troca direta de vínculo em 1 clique (quando houver 2 vínculos), legenda de horários (`4N1234` → `Qua · Noite (1–4º)`), drag & drop de arquivos, calendário popover e atalho para documentos pendentes de assinatura no **SIPAC**.
- **Responsivo no celular (iOS e Android)**: layout adaptado para telas pequenas com barra superior fixa, drawers laterais para Menu, Perfil e Informações da turma, cards de disciplinas/atividades sem tabelas apertadas e lista vertical de notas no modal.
- **Configurável no popup** *(extensão)*: ligue ou desligue qualquer recurso ou bloco ocultado (notícias, últimas atualizações, painéis vazios, link Modo Mobile) em tempo real.

---

## Instalação

Escolha o guia para a sua plataforma:

| Plataforma | Método | Guia |
| :--- | :--- | :--- |
| **Desktop** (Chrome, Brave, Edge, Firefox...) | Userscript 1-clique ou Extensão local | [Guia para Desktop](docs/desktop.md) |
| **iOS / iPadOS** (Safari) | App **Userscripts** + **Atalhos (Shortcuts)** | [Guia para iOS](docs/ios.md) |
| **Android** (Firefox, Edge...) | **Violentmonkey** / **Tampermonkey** | [Guia para Android](docs/android.md) |

👉 Link direto do userscript (para quem já tem gerenciador instalado):
**[`sigaa-clean.user.js`](https://raw.githubusercontent.com/ArthurWillers/sigaa-clean-light/main/userscript/sigaa-clean.user.js)**

## Desenvolvimento

- Código-fonte em `extension/` (`sigaa.js`, `sigaa.css`, `popup.*`, `manifest.json`).
- O userscript em `userscript/sigaa-clean.user.js` é gerado automaticamente a partir de `extension/`:

```bash
node scripts/build-userscript.mjs
```
