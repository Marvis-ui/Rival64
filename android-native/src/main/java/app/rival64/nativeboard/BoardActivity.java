package app.rival64.nativeboard;
import android.app.*;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.view.*;
import android.widget.*;
import android.webkit.WebView;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;

public class BoardActivity extends Activity {
 private WebView runtime;
 private String room="",key="";
 private boolean posting=false,polling=false,promoting=false;
 private int revision=0;
 private final android.os.Handler handler=new android.os.Handler(android.os.Looper.getMainLooper());
 private Button online,match;
 private String session="",account="";
 private boolean queued,playing;
 private void signIn(){
  LinearLayout fields=new LinearLayout(this);fields.setOrientation(LinearLayout.VERTICAL);
  EditText user=new EditText(this),code=new EditText(this);
  user.setHint("Username");code.setHint("Rival64 sign-in key");
  code.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);
  fields.addView(user);fields.addView(code);
  new AlertDialog.Builder(this).setTitle("Sign in").setView(fields).setPositiveButton("Sign in",(dialog,i)->{
   try{network("@login",new JSONObject().put("action","login").put("name",user.getText().toString()).put("code",code.getText().toString()).toString());}
   catch(JSONException e){status.setText("Check your account details.");}
  }).show();
 }
 private void matchmaking(){
  if(!room.isEmpty()){
   if(queued)network("/"+room+"/cancel","{}");
   else if(playing)new AlertDialog.Builder(this).setTitle("Resign game?").setPositiveButton("Resign",(d,i)->network("/"+room+"/resign","{}")).setNegativeButton("Keep playing",null).show();
   else friends();
   return;
  }
  boolean signed=!session.isEmpty();
  String[] items=signed?new String[]{"Casual · 5 min","Rated · 5 min","Sign out"}:new String[]{"Casual · 5 min","Sign in for rated games"};
  new AlertDialog.Builder(this).setTitle(signed?account:"Find a match").setItems(items,(d,i)->{
   if(i==2){session=account="";match.setText("Find a match");return;}
   if(i==1&&!signed){signIn();return;}
   network("","{\"minutes\":5,\"increment\":0,\"queue\":true,\"rated\":"+(i==1)+"}");
  }).show();
 }

 private void network(String path,String body){
  if(posting||body==null&&polling)return;
  final int stamp=++revision;final String seat=key,cookie=session;posting=body!=null;polling=true;
  new Thread(()->{
   try{
    boolean hub=path.startsWith("@");
    java.net.HttpURLConnection con=(java.net.HttpURLConnection)new java.net.URL("https://rival64.vercel.app/api/"+(hub?"hub":"rooms"+path)).openConnection();
    if(!cookie.isEmpty())con.setRequestProperty("Cookie",cookie);
    con.setConnectTimeout(6000);con.setReadTimeout(8000);con.setInstanceFollowRedirects(false);
    if(!seat.isEmpty())con.setRequestProperty("Authorization","Bearer "+seat);
    if(body!=null){con.setDoOutput(true);con.setRequestProperty("Content-Type","application/json");try(OutputStream out=con.getOutputStream()){out.write(body.getBytes(StandardCharsets.UTF_8));}}
    if(path.equals("@login")){
     String header=con.getHeaderField("Set-Cookie");
     if(con.getResponseCode()!=200||header==null||!header.startsWith("r64="))throw new IOException();
     final String authenticated=header.split(";",2)[0];con.disconnect();
     handler.post(()->{if(stamp==revision){posting=polling=false;session=authenticated;network("@profile",null);}});
     return;
    }
    JSONObject r;
    try(BufferedReader reader=new BufferedReader(new InputStreamReader(con.getInputStream(),StandardCharsets.UTF_8))){
     StringBuilder text=new StringBuilder();String line;while((line=reader.readLine())!=null)text.append(line);r=new JSONObject(text.toString());
    }finally{con.disconnect();}
    if(hub){
     final String title=r.getString("username")+" · Blitz "+r.getJSONObject("ratings").getInt("blitz");
     handler.post(()->{if(stamp==revision){posting=polling=false;account=title;match.setText(title+" · Find a match");}});
     return;
    }
    String id=java.util.UUID.fromString(r.getString("id")).toString();
    if(r.isNull("color"))throw new IOException();
    handler.post(()->{
     if(stamp!=revision||isDestroyed())return;
     posting=polling=false;room=id;key=r.optString("key",key);
     getPreferences(0).edit().putString("room",room).putString("key",key).apply();
     queued=r.optBoolean("queue")&&"waiting".equals(r.optString("phase"));playing="playing".equals(r.optString("phase"));
     match.setText(queued?"Cancel search":playing?"Resign":"Game options");
     online.setEnabled(!queued);online.setText("Share or leave game");
     play("{room:"+r.toString()+"}");
    });
   }catch(Exception e){handler.post(()->{if(stamp==revision){posting=polling=false;status.setText("Could not update game. Check connection or invite.");}});}
  }).start();
 }
 private void friends(){
  if(room.isEmpty()){
   EditText code=new EditText(this);code.setHint("Invite code or link");
   new AlertDialog.Builder(this).setTitle("Play a friend").setView(code)
    .setPositiveButton("Join",(d,i)->{try{String id=java.util.UUID.fromString(code.getText().toString().trim().replaceFirst("^.*game=","")).toString();network("/"+id+"/join","{}");}catch(Exception e){status.setText("Invalid code");}})
    .setNeutralButton("Create 5 min",(d,i)->network("","{\"minutes\":5,\"increment\":0}")).show();
  }else new AlertDialog.Builder(this).setTitle("Online game").setMessage("Forgetting your seat leaves the clock running.")
    .setPositiveButton("Share invite",(d,i)->startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,"https://rival64.vercel.app/?game="+room),"Invite")))
    .setNegativeButton("Forget seat",(d,i)->{revision++;posting=polling=false;room=key="";getPreferences(0).edit().remove("room").remove("key").apply();online.setText("Play a friend");queued=playing=false;match.setText("Find a match");if(!session.isEmpty())network("@profile",null);play("{restore:"+getPreferences(0).getString("moves","[]")+"}");}).show();
 }
 private TextView status;
 private final Button[] cells=new Button[64];
 private String script(String name)throws IOException{
  try(BufferedReader in=new BufferedReader(new InputStreamReader(getAssets().open(name),StandardCharsets.UTF_8))){
   StringBuilder out=new StringBuilder();String line;
   while((line=in.readLine())!=null)out.append(line).append('\n');
   return out.toString();
  }
 }
 private Button button(String title,Runnable run){
  Button b=new Button(this);b.setText(title);b.setPadding(0,0,0,0);b.setOnClickListener(v->run.run());return b;
 }
 public void onCreate(Bundle saved){
  super.onCreate(saved);
  ScrollView scroll=new ScrollView(this);LinearLayout stack=new LinearLayout(this);stack.setOrientation(LinearLayout.VERTICAL);
  stack.setOnApplyWindowInsetsListener((v,insets)->{v.setPadding(0,insets.getSystemWindowInsetTop(),0,insets.getSystemWindowInsetBottom());return insets;});
  scroll.addView(stack);setContentView(scroll);
  status=new TextView(this);status.setTextSize(23);status.setPadding(16,24,16,24);stack.addView(status);
  room=getPreferences(0).getString("room","");key=getPreferences(0).getString("key","");
  online=button(room.isEmpty()?"Play a friend":"Share or leave game",this::friends);stack.addView(online);
  match=button("Find a match",this::matchmaking);stack.addView(match);
  int size=Math.min(getResources().getDisplayMetrics().widthPixels,720*getResources().getDisplayMetrics().densityDpi/160)/8;
  GridLayout grid=new GridLayout(this);grid.setColumnCount(8);stack.addView(grid);
  for(int i=0;i<64;i++){
   final int index=i;Button b=button("",()->play(Integer.toString(index)));cells[i]=b;
   b.setTextColor(0xff101010);b.setTextSize(0,size*.62f);b.setMinWidth(0);b.setMinHeight(0);
   grid.addView(b,new ViewGroup.LayoutParams(size,size));
  }
  for(String action:new String[]{"undo","flip","new"})stack.addView(button(action.equals("new")?"New game":action,()->play(JSONObject.quote(action))));
  stack.addView(button("Play online",()->startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://rival64.vercel.app/")))));
  runtime=new WebView(this);runtime.getSettings().setJavaScriptEnabled(true);runtime.getSettings().setBlockNetworkLoads(true);
  try{runtime.evaluateJavascript(script("chess.js")+"\n"+script("board.js")+"\nnativeMove({restore:"+getPreferences(0).getString("moves","[]")+"})",this::render);handler.postDelayed(new Runnable(){public void run(){if(!room.isEmpty()&&hasWindowFocus())network("/"+room,null);handler.postDelayed(this,650);}},650);}
  catch(IOException e){status.setText("Offline rules unavailable");}
 }
 private void play(String arg){runtime.evaluateJavascript("nativeMove("+arg+")",this::render);}
 private void render(String result){
  try{
   JSONObject state=new JSONObject(new JSONTokener(result).nextValue().toString());status.setText(state.getString("status"));
   for(int i=0;i<64;i++){
    JSONObject c=state.getJSONArray("cells").getJSONObject(i);String piece=c.getString("piece");boolean target=c.getBoolean("target");
    cells[i].setText(target&&piece.isEmpty()?"•":piece);cells[i].setContentDescription(c.getString("square")+" "+piece);
    cells[i].setBackgroundColor(c.getBoolean("active")?0xffff996c:target?0xff88d8b0:(i/8+i%8)%2==0?0xffeef3f5:0xff86aabc);
   }
   if(room.isEmpty())getPreferences(0).edit().putString("moves",state.getJSONArray("history").toString()).apply();
   if(!state.isNull("submit"))network("/"+room+"/move",state.getJSONObject("submit").toString());
   if(state.getBoolean("promotion")&&!promoting){promoting=true;new AlertDialog.Builder(this).setOnDismissListener(d->promoting=false).setTitle("Promote").setItems(new String[]{"♛","♜","♝","♞"},(d,i)->play(JSONObject.quote("qrbn".substring(i,i+1)))).setOnCancelListener(d->play("'cancel'")).show();}
  }catch(Exception e){status.setText("Unable to display board");}
 }
 protected void onDestroy(){revision++;handler.removeCallbacksAndMessages(null);if(runtime!=null)runtime.destroy();super.onDestroy();}
}