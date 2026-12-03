# Instalação e Atualização no Android

O **SIG Clean** funciona no Android como userscript com **atualização automática nativa** gerenciada pela própria extensão.

URL direta do script:
```text
https://raw.githubusercontent.com/ArthurWillers/sigaa-clean-light/main/userscript/sigaa-clean.user.js
```

```mermaid
flowchart TD
    A[Usar navegador Android com suporte a extensões<br/>ex.: Firefox ou Edge] --> B[Instalar Violentmonkey ou Tampermonkey<br/>pela loja de extensões do navegador]
    B --> C[Abrir a URL Raw do sigaa-clean.user.js no navegador]
    C --> D[Confirmar instalação na tela da extensão]
    D --> E[Atualização automática via @updateURL e @downloadURL]
    E --> F[Pronto: Script ativo e atualizado automaticamente]
```

---

## 1. Escolha um navegador com suporte a extensões

> **Aviso:** O Google Chrome (e o navegador padrão do Android) **não suporta extensões** no celular. Qualquer navegador Android com suporte a extensões funciona normalmente — os mais práticos são:

- **Mozilla Firefox** (recomendado — loja oficial de extensões integrada)
- **Microsoft Edge** (suporte nativo a extensões no Android)

---

## 2. Instale o gerenciador de Userscripts

Pelo menu de **Extensões** do navegador escolhido, instale uma das extensões abaixo:

- **Violentmonkey** *(recomendado, leve e open source)*
- **Tampermonkey**

---

## 3. Instale o SIG Clean

1. Com o navegador aberto, acesse o link direto abaixo:

   👉 **[Instalar `sigaa-clean.user.js`](https://raw.githubusercontent.com/ArthurWillers/sigaa-clean-light/main/userscript/sigaa-clean.user.js)**

2. O **Violentmonkey** ou **Tampermonkey** vai interceptar o arquivo automaticamente e abrir a tela de confirmação.
3. Toque em **Instalar** / **Confirmar instalação**.
4. Abra `https://sig.iffarroupilha.edu.br/sigaa` e recarregue a página.

---

## 4. Atualização automática

Você **não precisa** baixar o arquivo novamente quando sair uma nova versão:

- O script inclui os cabeçalhos `@version`, `@updateURL` e `@downloadURL` apontando para este repositório.
- O **Violentmonkey** / **Tampermonkey** verifica e instala novas versões automaticamente em segundo plano.
- Se quiser forçar a atualização na hora, basta abrir o painel da extensão no navegador e tocar em **Verificar atualizações**.

---

[← Voltar ao README](../README.md)
