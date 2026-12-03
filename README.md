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

### Visão geral da instalação no celular

```mermaid
flowchart TD
    A[Instalar SIGAA Clean no Celular] --> B{Qual sistema?}

    %% Ramo iOS
    B -->|iOS / iPhone| C1[Instalar app 'Userscripts' na App Store]
    C1 --> C2[Abrir app Userscripts e definir pasta padrão<br/>ex.: On My iPhone/Userscripts]
    C2 --> C3[Ajustes > Apps > Safari > Extensões > Userscripts<br/>Ativar extensão e permitir no domínio do SIGAA]
    C3 --> C4[Criar Atalho no app Shortcuts para baixar/atualizar]
    C4 --> C5[Ação: Get Contents of URL<br/>URL Raw do sigaa-clean.user.js]
    C5 --> C6[Ação: Set Name<br/>Nome: sigaa-clean.user.js<br/>Don't Include File Extension: On]
    C6 --> C7[Ação: Save File<br/>Entrada: Renamed Item<br/>Ask Where to Save: Off<br/>Destination: pasta Userscripts<br/>Subpath: em branco<br/>Overwrite If File Exists: On]
    C7 --> C8[Opcional: Adicionar à Tela de Início ou<br/>criar Automação por horário no Shortcuts]
    C8 --> Z[Pronto: Script ativo no Safari e atualizável com 1 toque]

    %% Ramo Android
    B -->|Android| D1[Usar um navegador com suporte a extensões<br/>ex.: Firefox ou Edge — o Chrome mobile não suporta extensões]
    D1 --> D2[Instalar extensão Violentmonkey ou Tampermonkey<br/>na loja de extensões do navegador]
    D2 --> D3[Abrir a URL Raw do sigaa-clean.user.js no navegador]
    D3 --> D4[Confirmar instalação na tela da extensão]
    D4 --> D5[Atualização automática gerenciada pela extensão<br/>via @updateURL e @downloadURL]
    D5 --> Z2[Pronto: Script ativo e atualizado automaticamente]
```

---

## Desenvolvimento

- Código-fonte em `extension/` (`sigaa.js`, `sigaa.css`, `popup.*`, `manifest.json`).
- O userscript em `userscript/sigaa-clean.user.js` é gerado automaticamente a partir de `extension/`:

```bash
node scripts/build-userscript.mjs
```
