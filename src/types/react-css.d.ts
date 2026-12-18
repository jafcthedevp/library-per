import "react";

/** Variables CSS propias que los componentes asignan en `style`. */
declare module "react" {
  interface CSSProperties {
    "--reader-text-size"?: string;
  }
}
