import { db } from './index.ts';
import { users } from './schema.ts';
import { eq } from 'drizzle-orm';

export async function getOrCreateUser(uid: string, email: string) {
  try {
    const result = await db.insert(users)
      .values({
        uid,
        email,
        targetExam: 'BOARD', // default, can be customized later
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Error in getOrCreateUser:', error);
    throw new Error('Database user sync failed.', { cause: error });
  }
}

export async function updateUserProfile(
  uid: string,
  profileData: {
    targetExam?: string;
    chibiGender?: 'masculine' | 'feminine' | 'neutral';
    chibiHat?: 'none' | 'nerd-glasses' | 'graduation-cap' | 'headbands' | 'flower';
    chibiTop?: 'hoodie' | 'tshirt' | 'sweater' | 'jacket';
    chibiPants?: 'jeans' | 'sweatpants' | 'shorts' | 'skirt';
    chibiShoes?: 'sneakers' | 'boots' | 'slippers';
    chibiSkinColor?: string;
    chibiHairColor?: string;
    chibiClothingColor?: string;
    onboardingCompleted?: boolean;
  }
) {
  try {
    const result = await db.update(users)
      .set(profileData)
      .where(eq(users.uid, uid))
      .returning();
    return result[0];
  } catch (error) {
    console.error('Error in updateUserProfile:', error);
    throw new Error('Database profile update failed.', { cause: error });
  }
}
