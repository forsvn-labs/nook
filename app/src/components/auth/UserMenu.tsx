import { useState, useEffect } from "react";
import { useSession, signOut } from "@/lib/auth-client";
import { useRoute } from "@/lib/router";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconLogout } from "@tabler/icons-react";

export function UserMenu() {
  const { data: session } = useSession();
  const { navigate } = useRoute();
  const [imgError, setImgError] = useState(false);

  const image = session?.user?.image;

  useEffect(() => {
    setImgError(false);
  }, [image]);

  if (!session) return null;

  const email = session.user?.email ?? "";
  const name = session.user?.name ?? email.split("@")[0];
  const initial = (name[0] ?? "?").toUpperCase();

  const performSignOut = async () => {
    // better-auth 1.7 types the all-optional body as required; runtime treats {} and no argument the same.
    await signOut({});
    navigate("/");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 rounded-full p-0 border-2 border-border"
          title={email}
          aria-label="User menu"
        >
          {image && !imgError ? (
            <img
              src={image}
              alt={name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full rounded-full object-cover"
            />
          ) : (
            <div className="flex items-center justify-center w-full h-full rounded-full bg-secondary text-secondary-foreground text-xs font-medium">
              {initial}
            </div>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <div className="px-3 py-2">
          <p className="text-sm font-medium">{name}</p>
          <p className="text-xs text-muted-foreground">{email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => void performSignOut()}>
          <IconLogout className="w-4 h-4 mr-2" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
