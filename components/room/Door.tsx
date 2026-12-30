"use client";

import dynamic from "next/dynamic";
import s from "./room.module.css";

/** Keeps the 3D code out of every other page: it's only fetched once you're here. */
const Room = dynamic(() => import("./Room"), { ssr: false, loading: Opening });

export function Opening() {
  return (
    <div className={s.opening} role="status">
      <p>Opening the room…</p>
    </div>
  );
}

export default function Door() {
  return (
    <>
      <Room />
      <noscript>
        <p className={s.opening}>
          <span>
            The room needs JavaScript. <a href="/?mode=playful">See the playful site instead</a>
          </span>
        </p>
      </noscript>
    </>
  );
}
