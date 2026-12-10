# Mercatto

Aplicativo familiar de compras para Cloudflare Workers e D1. Use um repositório privado e Node.js 24.

## Testes

- Execute `npm test` para os testes com SQLite em memória.
- Execute `npm start` para testar em um banco separado no PC. O link temporário impresso é privado.
- O fluxo em `.github/workflows/testes.yml` executa os testes em pushes e pull requests quando incluído no repositório.

## Publicação

Conecte o repositório ao **Worker existente** em Settings → Builds. Use a raiz, a branch main, Node 24, build `npm test` e deploy `npx wrangler@4 deploy --keep-vars`. Mantenha previews com dados reais desativados.

Preserve o vínculo DB de wrangler.jsonc. O identificador do banco é necessário. Segredos ficam apenas no Worker. O comando opcional `npm run deploy` também aplica schema.sql e exige permissão de edição do D1. Execute migrações antes de publicar versões que alterem o esquema. Exporte um backup JSON antes de atualizar.

FAMILIA é obrigatório. GEMINI_API_KEY, MODELO, GOOGLE_CLIENT_ID, GOOGLE_EMAILS e GOOGLE_ONLY são opcionais. Nunca envie senhas, dados da família, arquivos SQLite, chaves Android ou notas fiscais ao repositório.
