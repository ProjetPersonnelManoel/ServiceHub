import type { Request, Response } from "express";
import { ProfileService } from "../services/profiles.services";

const service = new ProfileService();

// req.user est garanti par authenticate ; ids et body déjà validés par validate()
export class ProfilesController {
  // GET /api/providers/:id
  getProvider = async (req: Request, res: Response) => {
    res.json(await service.getProvider(Number(req.params.id)));
  };

  // PUT /api/providers/me/profile
  saveMyProfile = async (req: Request, res: Response) => {
    res.json(await service.saveMyProfile(req.user!.id, req.body));
  };
}
