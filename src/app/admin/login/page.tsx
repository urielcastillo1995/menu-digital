"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("test@test.com");
  const [password, setPassword] = useState("123456");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    setLoading(false);
    if (!res.ok) {
      setError("Credenciales inválidas");
      return;
    }
    const data = await res.json();
    router.push(data.role === "SUPER_ADMIN" ? "/super-admin" : "/admin");
    router.refresh();
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#faf8f5] p-6">
      <div className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-sm">
        <Link href="/" className="text-lg font-black">🍽️ Salur</Link>
        <h1 className="mt-4 text-xl font-bold">Entrar al panel</h1>
        <p className="text-sm text-neutral-500">Gestiona tu menú, pedidos y marca.</p>

        <form onSubmit={login} className="mt-5 space-y-3">
          <input
            type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="Email" className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm"
          />
          <input
            type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder="Contraseña" className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm"
          />
          {error && <p className="text-sm text-red-500">{error}</p>}
          <button type="submit" disabled={loading} className="w-full rounded-xl bg-[#E8552A] py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {loading ? "…" : "Entrar"}
          </button>
        </form>

        <div className="mt-5 rounded-xl bg-neutral-50 p-3 text-xs text-neutral-500">
          <p className="font-semibold text-neutral-600">Cuenta de prueba:</p>
          <p>• test@test.com / 123456 — Administrador</p>
        </div>

        <p className="mt-4 text-center text-sm text-neutral-500">
          ¿No tienes cuenta?{" "}
          <Link href="/registro" className="font-semibold text-[#E8552A] hover:underline">
            Regístrate gratis →
          </Link>
        </p>
      </div>
    </main>
  );
}
