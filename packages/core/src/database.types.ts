
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity": {
                  Row: {
                    "actor_id": string | null,"city_id": string | null,"comment_id": string | null,"created_at": string,"id": string,"kind": Database["public"]['Enums']["activity_kind"],"night_id": string | null,"reaction": Database["public"]['Enums']["reaction"] | null,"read_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"city_id"?: string | null,"comment_id"?: string | null,"created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["activity_kind"],"night_id"?: string | null,"reaction"?: Database["public"]['Enums']["reaction"] | null,"read_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"city_id"?: string | null,"comment_id"?: string | null,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["activity_kind"],"night_id"?: string | null,"reaction"?: Database["public"]['Enums']["reaction"] | null,"read_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "night_comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_night_id_fkey"
      columns: ["night_id"]
isOneToOne: false
      referencedRelation: "nights"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_pushes": {
                  Row: {
                    "actor_id": string | null,"kind": Database["public"]['Enums']["activity_kind"],"sent_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"kind": Database["public"]['Enums']["activity_kind"],"sent_at"?: string,"user_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"kind"?: Database["public"]['Enums']["activity_kind"],"sent_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_pushes_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_pushes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"allowed_phrases": {
                  Row: {
                    "created_at": string,"phrase": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"phrase": string
                  }
                  Update: {
                    "created_at"?: string,"phrase"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audience_members": {
                  Row: {
                    "created_at": string,"member_id": string,"owner_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"member_id": string,"owner_id": string
                  }
                  Update: {
                    "created_at"?: string,"member_id"?: string,"owner_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audience_members_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audience_members_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"blocked_terms": {
                  Row: {
                    "created_at": string,"term": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"term": string
                  }
                  Update: {
                    "created_at"?: string,"term"?: string
                  }
                  Relationships: [
                    
                  ]
                },"checkins": {
                  Row: {
                    "created_at": string,"id": string,"night_id": string,"photo_back": string,"photo_front": string,"position": number,"user_id": string,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"night_id": string,"photo_back": string,"photo_front": string,"position": number,"user_id"?: string,"venue_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"night_id"?: string,"photo_back"?: string,"photo_front"?: string,"position"?: number,"user_id"?: string,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "checkins_night_id_user_id_fkey"
      columns: ["night_id","user_id"]
isOneToOne: false
      referencedRelation: "nights"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "checkins_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"cities": {
                  Row: {
                    "country_code": string,"created_at": string,"id": string,"name": string,"time_zone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "country_code"?: string,"created_at"?: string,"id"?: string,"name": string,"time_zone"?: string
                  }
                  Update: {
                    "country_code"?: string,"created_at"?: string,"id"?: string,"name"?: string,"time_zone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"follows": {
                  Row: {
                    "created_at": string,"followee_id": string,"follower_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"followee_id": string,"follower_id": string
                  }
                  Update: {
                    "created_at"?: string,"followee_id"?: string,"follower_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "follows_followee_id_fkey"
      columns: ["followee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follows_follower_id_fkey"
      columns: ["follower_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"list_items": {
                  Row: {
                    "created_at": string,"list_id": string,"note": string,"position": number,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"list_id": string,"note"?: string,"position": number,"venue_id": string
                  }
                  Update: {
                    "created_at"?: string,"list_id"?: string,"note"?: string,"position"?: number,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "list_items_list_id_fkey"
      columns: ["list_id"]
isOneToOne: false
      referencedRelation: "lists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "list_items_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"lists": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"title": string,"user_id": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string,"id"?: string,"title": string,"user_id"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"title"?: string,"user_id"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "lists_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"night_comments": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"night_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"night_id": string,"user_id"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"night_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "night_comments_night_id_fkey"
      columns: ["night_id"]
isOneToOne: false
      referencedRelation: "nights"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "night_comments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"night_companions": {
                  Row: {
                    "night_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "night_id": string,"user_id": string
                  }
                  Update: {
                    "night_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "night_companions_night_id_fkey"
      columns: ["night_id"]
isOneToOne: false
      referencedRelation: "nights"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "night_companions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"night_prompts": {
                  Row: {
                    "city_id": string,"fires_at": string,"sent_at": string | null,"week_of": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city_id": string,"fires_at": string,"sent_at"?: string | null,"week_of": string
                  }
                  Update: {
                    "city_id"?: string,"fires_at"?: string,"sent_at"?: string | null,"week_of"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "night_prompts_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    }
                  ]
                },"night_reactions": {
                  Row: {
                    "created_at": string,"night_id": string,"reaction": Database["public"]['Enums']["reaction"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"night_id": string,"reaction": Database["public"]['Enums']["reaction"],"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"night_id"?: string,"reaction"?: Database["public"]['Enums']["reaction"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "night_reactions_night_id_fkey"
      columns: ["night_id"]
isOneToOne: false
      referencedRelation: "nights"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "night_reactions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"nights": {
                  Row: {
                    "city_id": string,"created_at": string,"id": string,"night_of": string,"review": string,"user_id": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "city_id": string,"created_at"?: string,"id"?: string,"night_of"?: string,"review"?: string,"user_id"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "city_id"?: string,"created_at"?: string,"id"?: string,"night_of"?: string,"review"?: string,"user_id"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "nights_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "nights_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"presence": {
                  Row: {
                    "cell": string,"city_id": string,"updated_at": string,"user_id": string,"zone_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cell": string,"city_id": string,"updated_at"?: string,"user_id"?: string,"zone_id"?: string | null
                  }
                  Update: {
                    "cell"?: string,"city_id"?: string,"updated_at"?: string,"user_id"?: string,"zone_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "presence_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "presence_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "presence_zone_id_fkey"
      columns: ["zone_id"]
isOneToOne: false
      referencedRelation: "zones"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"display_name": string,"ghost_mode": boolean,"home_city_id": string,"id": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"created_at"?: string,"display_name": string,"ghost_mode"?: boolean,"home_city_id": string,"id": string,"username": string
                  }
                  Update: {
                    "avatar_path"?: string | null,"created_at"?: string,"display_name"?: string,"ghost_mode"?: boolean,"home_city_id"?: string,"id"?: string,"username"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_home_city_id_fkey"
      columns: ["home_city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    }
                  ]
                },"push_settings": {
                  Row: {
                    "activity": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity"?: boolean,"user_id"?: string
                  }
                  Update: {
                    "activity"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_settings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"push_tokens": {
                  Row: {
                    "created_at": string,"platform": string,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"platform": string,"token": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"platform"?: string,"token"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_tokens_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ratings": {
                  Row: {
                    "ambience": Database["public"]['Enums']["ambience"],"beer_cents": number,"checkin_id": string,"created_at": string,"crowd_age": Database["public"]['Enums']["crowd_age"],"door_ease": Database["public"]['Enums']["door_ease"],"dress_code": Database["public"]['Enums']["dress_code"],"drink_cents": number,"empties_at_hour": number,"entry_cents": number,"fills_at_hour": number,"music": (Database["public"]['Enums']["music_genre"])[],"review": string,"score": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ambience": Database["public"]['Enums']["ambience"],"beer_cents": number,"checkin_id": string,"created_at"?: string,"crowd_age": Database["public"]['Enums']["crowd_age"],"door_ease": Database["public"]['Enums']["door_ease"],"dress_code": Database["public"]['Enums']["dress_code"],"drink_cents": number,"empties_at_hour": number,"entry_cents": number,"fills_at_hour": number,"music": (Database["public"]['Enums']["music_genre"])[],"review"?: string,"score": number
                  }
                  Update: {
                    "ambience"?: Database["public"]['Enums']["ambience"],"beer_cents"?: number,"checkin_id"?: string,"created_at"?: string,"crowd_age"?: Database["public"]['Enums']["crowd_age"],"door_ease"?: Database["public"]['Enums']["door_ease"],"dress_code"?: Database["public"]['Enums']["dress_code"],"drink_cents"?: number,"empties_at_hour"?: number,"entry_cents"?: number,"fills_at_hour"?: number,"music"?: (Database["public"]['Enums']["music_genre"])[],"review"?: string,"score"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "ratings_checkin_id_fkey"
      columns: ["checkin_id"]
isOneToOne: true
      referencedRelation: "checkins"
      referencedColumns: ["id"]
    }
                  ]
                },"route_saves": {
                  Row: {
                    "created_at": string,"night_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"night_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"night_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "route_saves_night_id_fkey"
      columns: ["night_id"]
isOneToOne: false
      referencedRelation: "nights"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "route_saves_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"venues": {
                  Row: {
                    "city_id": string,"created_at": string,"created_by": string | null,"id": string,"kind": Database["public"]['Enums']["venue_kind"],"lat": number | null,"lng": number | null,"name": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "city_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["venue_kind"],"lat"?: number | null,"lng"?: number | null,"name": string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "city_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["venue_kind"],"lat"?: number | null,"lng"?: number | null,"name"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "venues_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "venues_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"zones": {
                  Row: {
                    "city_id": string,"id": string,"lat": number,"lng": number,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city_id": string,"id"?: string,"lat": number,"lng": number,"name": string
                  }
                  Update: {
                    "city_id"?: string,"id"?: string,"lat"?: number,"lng"?: number,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "zones_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "venue_vibe": {
                  Row: {
                    "ambience": Database["public"]['Enums']["ambience"] | null,"avg_score": number | null,"crowd_age": Database["public"]['Enums']["crowd_age"] | null,"door_ease": Database["public"]['Enums']["door_ease"] | null,"dress_code": Database["public"]['Enums']["dress_code"] | null,"empties_at_hour": number | null,"fills_at_hour": number | null,"free_entry_share": number | null,"genre_counts": Json | null,"genres": (Database["public"]['Enums']["music_genre"])[] | null,"median_beer_cents": number | null,"median_drink_cents": number | null,"median_entry_cents": number | null,"ratings_count": number | null,"top_genre": Database["public"]['Enums']["music_genre"] | null,"venue_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "checkins_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "activity_push_message":
{ Args: { "p_id": string }; Returns: Json
                           },
"are_friends":
{ Args: { "a": string,"b": string }; Returns: boolean
                           },
"can_see":
{ Args: { "owner": string,"vis": Database["public"]['Enums']["visibility"] }; Returns: boolean
                           },
"check_in":
{ Args: { "p_id": string,"p_photo_back": string,"p_photo_front": string,"p_venue": string }; Returns: {
              "created_at": string,
"id": string,
"night_id": string,
"photo_back": string,
"photo_front": string,
"position": number,
"user_id": string,
"venue_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "checkins"
        isOneToOne: true
        isSetofReturn: false
      } },
"claim_activity_push":
{ Args: { "p_id": string }; Returns: Json
                           },
"claim_night_prompts":
{ Args: { "p_now"?: string }; Returns: {
              "city_id": string,"user_ids": (string)[]
            }[]
                           },
"delete_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"discover_lists":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,
"description": string,
"id": string,
"title": string,
"user_id": string,
"visibility": Database["public"]['Enums']["visibility"]
            }[]
                          SetofOptions: {
        from: "*"
        to: "lists"
        isOneToOne: false
        isSetofReturn: true
      } },
"feed":
{ Args: { "p_before_at"?: string,"p_before_id"?: string,"p_limit"?: number }; Returns: {
              "created_at": string,
"id": string,
"night_id": string,
"photo_back": string,
"photo_front": string,
"position": number,
"user_id": string,
"venue_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "checkins"
        isOneToOne: false
        isSetofReturn: true
      } },
"find_blocked_term":
{ Args: { "input": string }; Returns: string
                           },
"geohash6":
{ Args: { "lat": number,"lng": number }; Returns: string
                           },
"invoke_night_prompt":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"is_local":
{ Args: { "p_city_id": string,"p_user_id": string }; Returns: boolean
                           },
"is_time_zone":
{ Args: { "p_time_zone": string }; Returns: boolean
                           },
"local_badges":
{ Args: { "p_user_ids": (string)[] }; Returns: {
              "city_id": string,"city_name": string,"user_id": string
            }[]
                           },
"locked_counts":
{ Args: { "p_owner": string }; Returns: {
              "lists_chosen": number,"lists_followers": number,"nights_chosen": number,"nights_followers": number,"venues_chosen": number,"venues_followers": number
            }[]
                           },
"next_checkin_position":
{ Args: { "p_night": string }; Returns: number
                           },
"night_of":
{ Args: { "p_at": string,"p_time_zone": string }; Returns: string
                           },
"night_prompt_fires_at":
{ Args: { "p_city": string,"p_time_zone": string,"p_week_of": string }; Returns: string
                           },
"normalize_text":
{ Args: { "input": string }; Returns: string
                           },
"read_activity":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"register_push_token":
{ Args: { "p_platform": string,"p_token": string }; Returns: undefined
                           },
"search_venues":
{ Args: { "p_ambience"?: Database["public"]['Enums']["ambience"],"p_city_id": string,"p_crowd_ages"?: (Database["public"]['Enums']["crowd_age"])[],"p_free_entry"?: boolean,"p_max_drink_cents"?: number,"p_music"?: (Database["public"]['Enums']["music_genre"])[] }; Returns: {
              "ambience": Database["public"]['Enums']["ambience"],"avg_score": number,"crowd_age": Database["public"]['Enums']["crowd_age"],"genres": (Database["public"]['Enums']["music_genre"])[],"id": string,"kind": Database["public"]['Enums']["venue_kind"],"median_drink_cents": number,"median_entry_cents": number,"name": string,"ratings_count": number,"visibility": Database["public"]['Enums']["visibility"]
            }[]
                           },
"suggested_follows":
{ Args: { "p_city_id": string }; Returns: {
              "display_name": string,"id": string,"is_local": boolean,"username": string
            }[]
                           },
"venue_heat":
{ Args: { "p_venue_ids": (string)[] }; Returns: {
              "people_3h": number,"venue_id": string
            }[]
                           }
          }
          Enums: {
            "activity_kind": "follow"|"reaction"|"comment"|"route_save"|"badge","ambience": "talk"|"dance"|"lose_yourself","crowd_age": "age_18_21"|"age_22_25"|"age_26_30"|"age_31_35"|"age_36_plus","door_ease": "walk_in"|"queue"|"guest_list","dress_code": "none"|"casual"|"smart","music_genre": "techno"|"house"|"electronic"|"indie"|"rock"|"pop"|"commercial"|"reggaeton"|"latin"|"hiphop"|"jazz"|"funk_soul"|"live"|"other","reaction": "fuego"|"brindis"|"bailazo"|"envidia","venue_kind": "bar"|"cocktail_bar"|"club"|"concert"|"rave"|"party"|"event","visibility": "public"|"followers"|"chosen"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "activity_kind": ["follow", "reaction", "comment", "route_save", "badge"],"ambience": ["talk", "dance", "lose_yourself"],"crowd_age": ["age_18_21", "age_22_25", "age_26_30", "age_31_35", "age_36_plus"],"door_ease": ["walk_in", "queue", "guest_list"],"dress_code": ["none", "casual", "smart"],"music_genre": ["techno", "house", "electronic", "indie", "rock", "pop", "commercial", "reggaeton", "latin", "hiphop", "jazz", "funk_soul", "live", "other"],"reaction": ["fuego", "brindis", "bailazo", "envidia"],"venue_kind": ["bar", "cocktail_bar", "club", "concert", "rave", "party", "event"],"visibility": ["public", "followers", "chosen"]
          }
        }
} as const
