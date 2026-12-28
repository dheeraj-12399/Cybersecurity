create table public.questions(id bigint generated always as identity primary key,category text not null,
 level text not null check(level in('Beginner','Intermediate','Advanced')),kind text not null check(kind in('single','multi','tf')),
 prompt text not null,options jsonb not null,answer jsonb not null,explanation text not null);
create table public.attempts(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,
 category text not null,level text not null,qids bigint[] not null,started_at timestamptz not null default now(),deadline timestamptz not null,
 submitted_at timestamptz,score int,total int,review jsonb);
create index on public.attempts(user_id,submitted_at);
create table public.progress(user_id uuid primary key references auth.users on delete cascade,data jsonb not null,updated_at timestamptz not null default now());
alter table public.questions enable row level security; -- no policy: clients cannot read answers
alter table public.attempts enable row level security;
alter table public.progress enable row level security;
create policy own_read on public.attempts for select to authenticated using(user_id=auth.uid());
create policy own_all on public.progress for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

create function public.start_exam(p_cat text,p_level text,p_count int,p_minutes int) returns jsonb
language plpgsql security definer set search_path=public as $$
declare ids bigint[]; a attempts; qs jsonb;
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 select array_agg(id) into ids from (select id from questions where (p_cat='All' or category=p_cat) and (p_level='Any' or level=p_level)
   order by random() limit least(greatest(p_count,1),100)) x;
 if ids is null then raise exception 'No questions match that choice'; end if;
 insert into attempts(user_id,category,level,qids,deadline) values(auth.uid(),p_cat,p_level,ids,now()+make_interval(mins=>least(greatest(p_minutes,1),180))) returning * into a;
 select jsonb_agg(jsonb_build_object('id',q.id,'kind',q.kind,'prompt',q.prompt,'options',(select jsonb_agg(v order by random()) from jsonb_array_elements(q.options) v)) order by u.n)
   into qs from unnest(ids) with ordinality u(id,n) join questions q using(id);
 return jsonb_build_object('id',a.id,'seconds',extract(epoch from a.deadline-now())::int,'questions',qs);
end $$;

create function public.submit_exam(p_id uuid,p_answers jsonb) returns public.attempts
language plpgsql security definer set search_path=public as $$
declare a attempts; q questions; i bigint; mine jsonb; good boolean; s int:=0; r jsonb:='[]';
begin
 select * into a from attempts where id=p_id and user_id=auth.uid() for update;
 if not found then raise exception 'Attempt not found'; end if;
 if a.submitted_at is not null then return a; end if;
 if now()>a.deadline+interval '30 seconds' then p_answers:='{}'; end if; -- late answers do not count
 foreach i in array a.qids loop
  select * into q from questions where id=i; continue when not found;
  mine:=coalesce(p_answers->(i::text),'[]'); if jsonb_typeof(mine)<>'array' then mine:='[]'; end if;
  good:=(select jsonb_agg(v order by v) from jsonb_array_elements_text(mine) v) is not distinct from (select jsonb_agg(v order by v) from jsonb_array_elements_text(q.answer) v);
  if good then s:=s+1; end if;
  r:=r||jsonb_build_object('topic',q.category,'prompt',q.prompt,'mine',mine,'answer',q.answer,'ok',good,'why',q.explanation);
 end loop;
 update attempts set submitted_at=least(now(),deadline),score=s,total=jsonb_array_length(r),review=r where id=p_id returning * into a;
 return a;
end $$;
revoke execute on function public.start_exam,public.submit_exam from public,anon;
grant execute on function public.start_exam,public.submit_exam to authenticated;
