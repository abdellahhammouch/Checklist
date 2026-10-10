import { useForm } from "react-hook-form";
import { useState } from "react";
import { z } from "zod";
import { Layers3, ArrowRight } from "lucide-react";
import { api } from "./api";
export function Brand() {
  return (
    <div className="brand">
      <i>
        <Layers3 />
      </i>
      <span>
        AI Engineering <b>Hub</b>
      </span>
    </div>
  );
}
const labels: Record<string, string> = {
  login: "Sign in",
  invite: "Accept invitation",
  reset: "Reset password",
};
export function Login() {
  const [mode, set] = useState(
    location.hash.startsWith("#invite=") ? "invite" : "login",
  );
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
    reset,
  } = useForm<{
    email: string;
    password: string;
    first: string;
    last: string;
    token: string;
  }>({ shouldUnregister: true });
  const [note, msg] = useState("");
  return (
    <main className="login">
      <section>
        <Brand />
        <h1>{mode === "login" ? "Welcome back" : labels[mode]}</h1>
        <p>
          {mode === "login"
            ? "Sign in to your learning workspace."
            : "Use the one-time code from your administrator."}
        </p>
        <form
          key={mode}
          onSubmit={handleSubmit(async (values) => {
            try {
              if (
                mode === "login" &&
                !z.email().safeParse(values.email).success
              )
                throw Error("Enter a valid email address.");
              if (mode !== "login" && values.password.length < 12)
                throw Error("Use at least 12 characters.");
              await api("auth/" + mode, "POST", values);
              if (mode === "login") location.replace("/");
              else {
                history.replaceState(null, "", "/login");
                reset();
                set("login");
                msg("Password saved. Sign in to continue.");
              }
            } catch (e) {
              msg((e as Error).message);
            }
          })}
        >
          {mode === "login" ? (
            <label>
              Email
              <input required type="email" {...register("email")} />
            </label>
          ) : (
            <label>
              One-time code
              <input
                required
                defaultValue={location.hash.slice(8)}
                {...register("token")}
              />
            </label>
          )}
          {mode === "invite" && (
            <>
              <label>
                First name
                <input required {...register("first")} />
              </label>
              <label>
                Last name
                <input {...register("last")} />
              </label>
            </>
          )}
          <label>
            Password
            <input type="password" required {...register("password")} />
          </label>
          {note && <p role="alert">{note}</p>}
          <button disabled={isSubmitting} className="primary">
            {labels[mode]}
            <ArrowRight />
          </button>
        </form>
        <div className="row">
          {Object.keys(labels)
            .filter((m) => m !== mode)
            .map((m) => (
              <button
                key={m}
                onClick={() => {
                  reset();
                  msg("");
                  set(m);
                }}
              >
                {labels[m]}
              </button>
            ))}
        </div>
      </section>
    </main>
  );
}
