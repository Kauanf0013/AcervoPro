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
    const categoria = String(body.categoria || "Sugestão");
    const mensagem = String(body.mensagem || "").trim();

    if (mensagem.length < 5) {
      return NextResponse.json(
        { error: "Escreva uma mensagem com pelo menos 5 caracteres." },
        { status: 400 }
      );
    }

    const nomeUsuario =
      user.user_metadata?.nome ||
      user.user_metadata?.full_name ||
      user.email?.split("@")[0] ||
      "Estudante";

    const { error } = await supabase.from("feedbacks").insert({
      user_id: user.id,
      user_email: user.email,
      user_name: nomeUsuario,
      categoria,
      mensagem,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Erro interno ao enviar feedback." },
      { status: 500 }
    );
  }
}