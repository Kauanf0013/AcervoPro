import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = await request.json();
    const novosDados: Record<string, unknown> = { ...user.user_metadata };

    if (typeof body.nome === "string" && body.nome.trim()) {
      novosDados.nome = body.nome.trim();
      novosDados.full_name = body.nome.trim();
    }

    if ("saved_course_id" in body) {
      novosDados.saved_course_id = body.saved_course_id || null;
    }

    if ("saved_subject_id" in body) {
      novosDados.saved_subject_id = body.saved_subject_id || null;
    }

    const { error } = await supabase.auth.updateUser({
      data: novosDados,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Erro interno ao salvar preferências." },
      { status: 500 }
    );
  }
}