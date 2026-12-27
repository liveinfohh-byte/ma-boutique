-- Relit la base d'essai pour la comparer à la sauvegarde
set timezone = 'UTC';
create function pg_temp.relire() returns jsonb language plpgsql as $$
declare t record; v jsonb; d jsonb := '{}';
begin
  for t in select n.nspname, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and n.nspname in ('public','private') loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from %I.%I x', t.nspname, t.relname) into v;
    d := d || jsonb_build_object(t.nspname || '.' || t.relname, v);
  end loop;
  return jsonb_build_object('donnees', d, 'compte', jsonb_build_object(
    'tables', (select count(*) from pg_class where relkind = 'r' and relnamespace in ('public'::regnamespace,'private'::regnamespace)),
    'fonctions', (select count(*) from pg_proc where pronamespace in ('public'::regnamespace,'private'::regnamespace)),
    'declencheurs', (select count(*) from pg_trigger g join pg_class c on c.oid = g.tgrelid where not g.tgisinternal and c.relnamespace in ('public'::regnamespace,'private'::regnamespace)),
    'regles', (select count(*) from pg_policies where schemaname in ('public','private','storage'))));
end $$;
select pg_temp.relire();
