# AGENTS.md

Este arquivo contém instruções duradouras para agentes que trabalham neste repositório.

## Fonte de verdade

- Use `README.md` para visão geral e entrada do projeto.
- Use `specs/spec.md` para requisitos, regras, acessos, arquitetura, testes e pendências.
- Não transforme dúvida ou sugestão em decisão aprovada.
- Não use arquivos antigos removidos como autoridade depois da consolidação.

## Limites permanentes

- Não inventar catálogo de times, escudos, contas globais, regras dos editores ou identidade visual.
- Não adicionar plano pago, cobrança ou upgrade presumido.
- Confirmar no nível gratuito todo recurso, integração ou configuração antes de implementá-lo.
- Não executar código de servidor no GitHub Pages.
- Não gravar credenciais, chaves privadas ou tokens no frontend ou no repositório.
- Não armazenar senhas ou credenciais de e-mail no frontend ou no repositório. Contas globais oficiais são provisionadas pela migração 007.

## Arquitetura aprovada

- Front-end hospedado no GitHub Pages.
- Supabase para dados e serviços de backend necessários.
- Cargas públicas acessíveis sem login.
- Operações administrativas protegidas por autenticação e autorização no backend ou pelas políticas do banco.
- PDF gerado sob demanda; não armazenar cópia no Supabase até decisão futura.

## Dados de ambiente

- Configurar Supabase por ambiente.
- Tratar qualquer chave acessível ao navegador como chave pública.
- Proteger dados sensíveis e operações administrativas por políticas adequadas.
- Usar dados temporários somente em desenvolvimento ou teste e marcá-los claramente.
- Manter importadores e configurações preparados para catálogo, escudos e regras dos editores que serão fornecidos depois.

## Antes de implementar mudanças

- Leia o `README.md` e a especificação da mudança relacionada em `specs/spec.md` antes de alterar código.
- Siga as regras, limites e acessos documentados neste `AGENTS.md`.
- Se a especificação contrariar uma regra do projeto, pare e explique a contradição antes de implementar.
- Se não encontrar uma especificação relevante, peça esclarecimento antes de fazer uma mudança ampla.

## Regras de trabalho

- Não alterar código do produto enquanto a tarefa pedir apenas reorganização documental.
- Fazer mudanças pequenas e rastreáveis.
- Preservar requisitos, regras e critérios já explicitados pela documentação anterior.
- Registrar no documento relevante qualquer decisão pendente, conflito ou dependência externa.
- Não presumir ações disponíveis a responsáveis ou editores além do que foi aprovado.
- Atualizar a spec afetada junto de qualquer alteração funcional futura.

## Segurança e qualidade

- Validar dados no backend ou pelas políticas equivalentes.
- Testar visitante anônimo, responsável, editor, conta global e usuário não autorizado.
- Validar uploads por tipo, tamanho e conteúdo admitidos.
- Preservar proporção e transparência dos escudos; área máxima aprovada: 256 x 256 pixels.
- Cobrir cálculo de pontos, desempates, grupos, folgas, chave, classificação e limite de campeonatos com testes.

## Comandos importantes

Stack aprovada para a implementação inicial: HTML, CSS e JavaScript sem framework.
Não há etapa de build aprovada nesta fase.

Validacao documental no Windows:

### Validação documental disponível no Windows

```powershell
Get-ChildItem -Recurse -Filter *.md | Sort-Object FullName
```

```powershell
Get-ChildItem -Recurse -Include README.md,AGENTS.md,spec.md | Sort-Object FullName
```

## Critério de conclusão

Uma mudança está concluída quando:

- atende aos requisitos da spec correspondente;
- passa pelos critérios de aceitação;
- respeita acessos e pendências;
- não introduz decisão não registrada;
- inclui testes aplicáveis;
- mantém links e documentação consistentes.
