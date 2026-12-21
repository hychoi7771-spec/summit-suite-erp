-- 홈쇼핑 방송: 채널 추가 복사. 새 방송 건과 고른 연결 자료를 한 트랜잭션으로 등록한다.
-- 기존 행은 읽기만 하고 바꾸지 않는다. 호출자 권한(RLS)으로 실행된다.
CREATE OR REPLACE FUNCTION public.copy_broadcast_project(_source_id text, _project jsonb, _doc_ids text[] DEFAULT '{}'::text[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  _new_id text := upper(btrim(coalesce(_project->>'id', '')));
  _source_visible boolean;
  _wanted text[] := coalesce(_doc_ids, '{}'::text[]);
  _doc record;
  _next bigint;
  _doc_id text;
  _copied text[] := '{}'::text[];
BEGIN
  IF NOT public.is_broadcast_admin() THEN
    RAISE EXCEPTION '방송 건 추가는 관리자만 할 수 있습니다.' USING ERRCODE = '42501';
  END IF;

  SELECT p.is_visible INTO _source_visible FROM public.broadcast_projects p WHERE p.id = _source_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION '원본 방송 건을 찾을 수 없습니다.' USING ERRCODE = 'P0002';
  END IF;

  IF nullif(btrim(coalesce(_project->>'corp', '')), '') IS NULL
     OR nullif(btrim(coalesce(_project->>'product', '')), '') IS NULL
     OR nullif(btrim(coalesce(_project->>'channel', '')), '') IS NULL THEN
    RAISE EXCEPTION '법인, 상품, 채널은 필수입니다.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.broadcast_projects (
    id, corp, brand, product, composition, price, channel, broadcast_type, stage, conditions,
    channel_contact, recent, next_action, to_check, updated_on, folder_url, is_visible
  ) VALUES (
    _new_id,
    btrim(_project->>'corp'),
    nullif(btrim(coalesce(_project->>'brand', '')), ''),
    btrim(_project->>'product'),
    nullif(btrim(coalesce(_project->>'composition', '')), ''),
    nullif(btrim(coalesce(_project->>'price', '')), '')::integer,
    btrim(_project->>'channel'),
    nullif(btrim(coalesce(_project->>'broadcast_type', '')), ''),
    coalesce(nullif(btrim(coalesce(_project->>'stage', '')), ''), '1 기획'),
    nullif(btrim(coalesce(_project->>'conditions', '')), ''),
    nullif(btrim(coalesce(_project->>'channel_contact', '')), ''),
    nullif(btrim(coalesce(_project->>'recent', '')), ''),
    nullif(btrim(coalesce(_project->>'next_action', '')), ''),
    nullif(btrim(coalesce(_project->>'to_check', '')), ''),
    coalesce(nullif(btrim(coalesce(_project->>'updated_on', '')), '')::date, current_date),
    nullif(btrim(coalesce(_project->>'folder_url', '')), ''),
    -- 공개 여부가 오지 않으면 원본을 따른다 (숨긴 건이 실수로 공개되지 않게)
    coalesce((_project->>'is_visible')::boolean, _source_visible)
  );

  IF cardinality(_wanted) > 0 THEN
    -- 자료 번호가 겹치지 않게 같은 시점의 복사를 줄 세운다
    PERFORM pg_advisory_xact_lock(hashtext('broadcast_docs_next_id'));
    SELECT coalesce(max(substr(d.id, 2)::bigint), 0) INTO _next
      FROM public.broadcast_docs d WHERE d.id ~ '^D[0-9]+$';
    FOR _doc IN
      SELECT d.category, d.title, d.note, d.doc_date, d.url
        FROM public.broadcast_docs d
       WHERE d.project_id = _source_id AND d.id = ANY (_wanted)
       ORDER BY d.id
    LOOP
      _next := _next + 1;
      _doc_id := 'D' || lpad(_next::text, 2, '0');
      INSERT INTO public.broadcast_docs (id, project_id, category, title, note, doc_date, url)
      VALUES (_doc_id, _new_id, _doc.category, _doc.title, _doc.note, _doc.doc_date, _doc.url);
      _copied := _copied || _doc_id;
    END LOOP;
    IF cardinality(_copied) <> (SELECT count(DISTINCT x) FROM unnest(_wanted) AS x) THEN
      RAISE EXCEPTION '복사할 자료 중 일부를 찾을 수 없습니다. 창을 닫고 다시 시도해 주세요.' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  RETURN jsonb_build_object('id', _new_id, 'doc_ids', to_jsonb(_copied));
END;
$$;

REVOKE ALL ON FUNCTION public.copy_broadcast_project(text, jsonb, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.copy_broadcast_project(text, jsonb, text[]) TO authenticated, service_role;